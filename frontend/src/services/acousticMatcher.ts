import type { AcousticFingerprint, AudioSample, Phrase } from '../types'
import type { MoonshineRecognizeResponse } from './backendClient'

// 16 kHz mono PCM. Keep the time axis: the order of the sounds matters.
const N = 512
const windowSize = 400 // 25 ms
const hop = 240 // 15 ms
const bands = 24
export const FINGERPRINT_VERSION = 'mel24-pooled-v1'
const hann = Float32Array.from(
  { length: windowSize },
  (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (windowSize - 1)),
)
const cos = Float32Array.from({ length: N / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / N))
const sin = Float32Array.from({ length: N / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / N))
const bitReverse = Uint16Array.from({ length: N }, (_, i) => {
  let out = 0
  for (let j = N; j > 1; j >>= 1) {
    out = out * 2 + (i & 1)
    i >>= 1
  }
  return out
})
// Triangular filters equally spaced on the mel scale.
const edges = Array.from({ length: bands + 2 }, (_, i) =>
  Math.round(((780 * Math.pow(8100 / 780, i / (bands + 1)) - 700) * N) / 16000),
)
function spectrum(pcm: Float32Array, start: number, re: Float32Array, im: Float32Array) {
  re.fill(0)
  im.fill(0)
  for (let k = 0; k < windowSize; k++) {
    const pos = start + k
    re[bitReverse[k]] = hann[k] * (pcm[pos] - 0.96 * (pos ? pcm[pos - 1] : 0))
  }
  for (let size = 2; size <= N; size *= 2) {
    const half = size / 2
    for (let base = 0; base < N; base += size) {
      for (let k = 0; k < half; k++) {
        const a = base + k,
          b = a + half,
          tw = k * (N / size)
        const r = cos[tw] * re[b] - sin[tw] * im[b]
        const t = sin[tw] * re[b] + cos[tw] * im[b]
        re[b] = re[a] - r
        im[b] = im[a] - t
        re[a] += r
        im[a] += t
      }
    }
  }
  for (let k = 0; k <= N / 2; k++) re[k] = re[k] * re[k] + im[k] * im[k]
}

export async function extractAcousticFingerprint(blob: Blob): Promise<AcousticFingerprint> {
  const decoder = new OfflineAudioContext(1, 1, 16000)
  const audio = await decoder.decodeAudioData(await blob.arrayBuffer())
  const pcm = audio.getChannelData(0)
  const empty = { version: FINGERPRINT_VERSION, frames: [], peakEnergy: 0, activeDurationMs: 0 }
  const energy: number[] = []
  for (let start = 0; start + windowSize <= pcm.length; start += hop) {
    let sum = 0
    for (let k = 0; k < windowSize; k++) sum += pcm[start + k] ** 2
    energy.push(Math.sqrt(sum / windowSize))
  }
  const sorted = [...energy].sort((a, b) => b - a)
  const peak = sorted[3] ?? 0
  if (peak < 0.006) return empty
  // Ignore the room noise that remains during the recorder's trailing pause.
  const floor = sorted[Math.floor(0.9 * energy.length)]
  if (energy.length > 45 && floor > peak * 0.65) return empty
  const gate = Math.max(0.0015, peak * 0.04, Math.min(0.25 * peak, floor * 2.4))
  const active = energy.map((v, i) => (v >= gate ? i : -1)).filter((i) => i >= 0)
  if (active.length < 6) return empty
  const first = active[0]
  const last = active[active.length - 1]
  const count = Math.min(48, Math.ceil(active.length / 2))
  const frames = Array.from({ length: count }, () => new Array<number>(bands).fill(0))
  const re = new Float32Array(N),
    im = new Float32Array(N)
  const shape = new Float32Array(bands)
  for (let index = 0; index < active.length; index++) {
    const i = active[index]
    spectrum(pcm, i * hop, re, im)
    let mean = 0
    for (let j = 0; j < bands; j++) {
      const lo = edges[j],
        mid = edges[j + 1],
        hi = edges[j + 2]
      let power = 0
      for (let k = lo; k < mid; k++) power += (re[k] * (k - lo)) / (mid - lo)
      for (let k = mid; k < hi; k++) power += (re[k] * (hi - k)) / (hi - mid)
      const value = Math.log(power / (hi - lo) + 0.0005 * energy[i] ** 2)
      shape[j] = value
      mean += value / bands
    }
    // Remove overall loudness and normalize the spectral shape for cosine distance.
    let norm = 0
    for (let j = 0; j < bands; j++) {
      shape[j] -= mean
      norm += shape[j] ** 2
    }
    const scale = 1 / Math.sqrt(norm || 1)
    // Pool neighbouring frames to bound DTW cost even for long phrases.
    const target = frames[Math.floor((index * count) / active.length)]
    for (let j = 0; j < bands; j++) target[j] += shape[j] * scale
  }
  for (const frame of frames) {
    const scale = 1000 / (Math.hypot(...frame) || 1)
    for (let j = 0; j < bands; j++) frame[j] = Math.round(frame[j] * scale)
  }
  return {
    version: FINGERPRINT_VERSION,
    frames,
    peakEnergy: peak,
    activeDurationMs: (last - first + 1) * 15,
  }
}

function cosineDistance(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb)
  if (denom < 1e-8) return 1
  return Math.max(0, 1 - dot / denom)
}

export function computeDtwDistance(seqA: number[][], seqB: number[][]): number {
  const n = seqA.length
  const m = seqB.length
  if (n === 0 || m === 0) return Number.POSITIVE_INFINITY

  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(Number.POSITIVE_INFINITY),
  )
  dp[0][0] = 0

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = cosineDistance(seqA[i - 1], seqB[j - 1])
      const prev = Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
      dp[i][j] = cost + prev
    }
  }

  return dp[n][m] / (n + m)
}

export function hasSpeech(fp?: AcousticFingerprint): fp is AcousticFingerprint {
  return !!fp && fp.frames.length > 0 && fp.peakEnergy >= 0.006 && fp.activeDurationMs >= 90
}

export function registeredPhrases(phrases: Phrase[], samples: AudioSample[]): Phrase[] {
  const ids = new Set(samples.filter((s) => hasSpeech(s.fingerprint)).map((s) => s.phraseId))
  return phrases.filter((p) => ids.has(p.id) && p.text.trim())
}

function normalize(text: string): string {
  return text
    .normalize('NFC')
    .toLocaleLowerCase('mk')
    .replace(/[.,!?„“"'…:;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Distances are costs, not probabilities. A full phrase match can resolve
// close acoustic scores. Without one, require a distinct acoustic winner.
const ACOUSTIC_LIMIT = 0.145
const SIMILAR_PRONUNCIATION_LIMIT = 0.16
const CONFIRMED_LIMIT = 0.32
const LEARNED_LIMIT = 0.25
const MIN_LEAD = 0.012

type Evidence = Pick<MoonshineRecognizeResponse, 'transcript' | 'speech_detected'> & {
  confidence?: number | null
}

function negated(text: string) {
  return /(^| )(не|нема|немам|нејќам|немој|без)( |$)/.test(text)
}

// A missing or substituted sound may change one word. Never discard a
// whole word, accept an extra one, or approximate short words such as да/не.
function closePronunciation(heard: string, saved: string) {
  const words = heard.split(' ')
  const reference = saved.split(' ')
  if (words.length !== reference.length || negated(heard) !== negated(saved)) return false
  let changed = false
  for (let i = 0; i < words.length; i++) {
    const a = words[i],
      b = reference[i]
    if (a === b) continue
    if (changed || b.length < 4 || a.length > b.length || b.length - a.length > 1) return false
    let j = 0
    while (j < a.length && a[j] === b[j]) j++
    if (a.slice(j + (a.length === b.length ? 1 : 0)) !== b.slice(j + 1)) return false
    changed = true
  }
  return changed
}

export function matchAgainstPersonalizedProfile(
  query: AcousticFingerprint,
  phrases: Phrase[],
  samples: AudioSample[],
  recognition?: Evidence | null,
): Phrase | null {
  if (!hasSpeech(query) || recognition?.speech_detected === false) return null

  const heard = normalize(recognition?.transcript ?? '')
  const byId = new Map(
    phrases.filter((phrase) => phrase.text.trim()).map((phrase) => [phrase.id, phrase]),
  )
  const distances = new Map<string, number>()
  const aliases = new Set<string>()
  for (const { phraseId, fingerprint, asrTranscript } of samples) {
    if (!byId.has(phraseId) || !hasSpeech(fingerprint)) continue
    if (fingerprint.frames[0].length !== query.frames[0].length) continue
    const ratio = query.activeDurationMs / fingerprint.activeDurationMs
    const durationRatio = Math.max(ratio, 1 / ratio)
    if (durationRatio > 3) continue
    const cost = computeDtwDistance(query.frames, fingerprint.frames)
    // A short syllable can vary by a large fraction of its duration.
    const tolerance = Math.min(query.activeDurationMs, fingerprint.activeDurationMs) < 300 ? 2.1 : 1.25
    const distance = cost + Math.max(0, durationRatio - tolerance) * 0.16
    if (distance < (distances.get(phraseId) ?? Infinity)) distances.set(phraseId, distance)
    if (heard && asrTranscript && normalize(asrTranscript) === heard) aliases.add(phraseId)
  }

  const ranked = Array.from(distances, ([id, distance]) => {
    const phrase = byId.get(id)!
    return { phrase, label: normalize(phrase.text), distance }
  }).sort((a, b) => a.distance - b.distance)
  const [best, next] = ranked
  if (!best) return null
  if (next && best.distance < 0.001 && next.distance < 0.001) return null

  // Search all acoustically plausible labels, not just the nearest one.
  // Never emit the raw transcript or match a substring of a longer sentence.
  if (heard) {
    const exact = ranked.filter((r) => r.label === heard)
    if (exact.length) {
      return exact.length === 1 && exact[0].distance < CONFIRMED_LIMIT ? exact[0].phrase : null
    }
    const learned = ranked.filter((r) => aliases.has(r.phrase.id) && negated(heard) === negated(r.label))
    if (
      learned.length === 1 &&
      learned[0].distance < LEARNED_LIMIT &&
      learned[0].distance <= best.distance + 0.06
    ) {
      return learned[0].phrase
    }
    if (negated(heard) !== negated(best.label)) return null
  }

  if (next && next.distance - best.distance < MIN_LEAD) return null
  if (heard && best.distance < SIMILAR_PRONUNCIATION_LIMIT) {
    const close =
      closePronunciation(heard, best.label) ||
      samples.some(
        (s) =>
          s.phraseId === best.phrase.id &&
          hasSpeech(s.fingerprint) &&
          s.asrTranscript &&
          closePronunciation(heard, normalize(s.asrTranscript)),
      )
    if (close) return best.phrase
  }
  if (best.distance >= ACOUSTIC_LIMIT) return null
  if (recognition) {
    // On short sounds Moonshine can loop the same word several times. Only
    // collapse a pure repetition when the entire audio fits the saved word.
    const words = heard.split(' ')
    if (words.length > 1 && words.every((word) => word === best.label)) return best.phrase
    if (!heard && recognition.speech_detected) return best.phrase
    if ((recognition.confidence ?? 1) >= 0.75) return null
  }
  return best.phrase
}
