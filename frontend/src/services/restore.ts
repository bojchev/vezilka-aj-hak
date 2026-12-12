import type { AudioSample, Phrase, SpeechProfile } from '../types'
import { extractAcousticFingerprint } from './acousticMatcher'
import { blobToDataUrl } from './audioRecorder'

interface SavedData {
  profile: { id: string; name: string; createdAt: number } | null
  labels: { id: string; text: string; custom?: boolean }[]
  examples: { id: string; labelId: string; audio: Blob; createdAt: number; transcript?: string }[]
}

// Keep the newer profile intact while rebuilding the original acoustic fingerprints.
export async function restoreProfile(data: SavedData, phrases: Phrase[]) {
  if (!data.profile) return
  const { id, name, createdAt } = data.profile
  const profile: SpeechProfile = {
    id,
    name,
    createdAt: new Date(createdAt).toISOString(),
    updatedAt: new Date().toISOString(),
  }
  const sampled = new Set(data.examples.map((e) => e.labelId))
  const ids = new Map<string, string>()
  for (const label of data.labels) {
    if (!label.custom && !sampled.has(label.id)) continue
    let phrase = phrases.find(
      (p) => p.text.trim().toLowerCase() === label.text.trim().toLowerCase(),
    )
    if (!phrase) {
      phrase = {
        id: 'restored-' + label.id,
        text: label.text,
        category: 'custom',
        isDefault: false,
        createdAt: profile.createdAt,
      }
      phrases.push(phrase)
    }
    ids.set(label.id, phrase.id)
  }
  const samples: AudioSample[] = []
  for (const example of data.examples) {
    const phraseId = ids.get(example.labelId)
    if (!phraseId) continue
    const fingerprint = await extractAcousticFingerprint(example.audio).catch(() => undefined)
    samples.push({
      id: example.id,
      phraseId,
      fingerprint,
      asrTranscript: example.transcript,
      audioDataUrl: await blobToDataUrl(example.audio),
      mimeType: example.audio.type,
      durationMs: fingerprint?.activeDurationMs ?? 0,
      createdAt: new Date(example.createdAt).toISOString(),
    })
  }
  return { profile, phrases, samples }
}
