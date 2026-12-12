import clips from '../constants/voice.json'

export type TtsPlaybackState = 'idle' | 'loading' | 'speaking' | 'paused'
type StateChange = (state: TtsPlaybackState) => void
interface SpeakCallbacks {
  onStateChange: StateChange
  onError?: (message: string) => void
}

export function pendingSpeechLabel(state: TtsPlaybackState) {
  return state === 'loading' ? 'Се подготвува звукот…' : null
}

interface Playback {
  stop: () => void
  pause: () => void
  resume: () => void
}
let current: Playback | undefined

const normalize = (s: string) =>
  s
    .normalize('NFC')
    .toLocaleLowerCase('mk')
    .replace(/[.!?]+$/, '')
    .trim()
const recordings = new Map(Object.entries(clips).map(([id, phrase]) => [normalize(phrase), id]))

export function speakText(input: string, options: { rate?: number }, callbacks: SpeakCallbacks) {
  const text = input.trim().replace(/\s+/g, ' ')
  if (!text) return
  current?.stop()
  const rate = options.rate ?? 0.92
  const clip = recordings.get(normalize(text))
  const synth = window.speechSynthesis
  const voice = synth?.getVoices().find((v) => v.localService && /^mk(-|$)/i.test(v.lang))
  callbacks.onStateChange('loading')

  // Prefer fixed Macedonian audio for frequent messages, including emergency shortcuts.
  if (clip || !voice) {
    playAudio(text, clip, rate, callbacks)
    return
  }
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.voice = voice
  utterance.lang = 'mk-MK'
  utterance.rate = rate
  const playback: Playback = {
    stop() {
      current = undefined
      synth.cancel()
      callbacks.onStateChange('idle')
    },
    pause: () => synth.pause(),
    resume: () => synth.resume(),
  }
  current = playback
  utterance.onstart = () => {
    if (current === playback) callbacks.onStateChange('speaking')
  }
  utterance.onend = () => {
    if (current !== playback) return
    current = undefined
    callbacks.onStateChange('idle')
  }
  utterance.onerror = () => {
    if (current === playback) playAudio(text, undefined, rate, callbacks)
  }
  synth.speak(utterance)
}

function playAudio(text: string, clip: string | undefined, rate: number, callbacks: SpeakCallbacks) {
  const audio = new Audio()
  const request = new AbortController()
  let url: string | undefined
  const timeout = window.setTimeout(() => fail('Локалниот глас не одговори навреме.'), 90000)
  function finish() {
    if (current !== playback) return
    current = undefined
    clearTimeout(timeout)
    request.abort()
    audio.pause()
    if (url) URL.revokeObjectURL(url)
    callbacks.onStateChange('idle')
  }
  function fail(message = 'Читањето не успеа. Провери дали работи локалниот OmniVoice.') {
    if (current !== playback) return
    finish()
    callbacks.onError?.(message)
  }
  const playback: Playback = {
    stop: finish,
    pause: () => audio.pause(),
    resume: () => {
      void audio.play().catch(() => fail())
    },
  }
  current = playback
  audio.onended = finish
  audio.onerror = () => fail('Не може да се пушти аудиоснимката.')
  audio.onplaying = () => {
    clearTimeout(timeout)
    if (current === playback) callbacks.onStateChange('speaking')
  }
  async function start() {
    if (clip) {
      audio.src = '/audio/' + clip + '.wav'
    } else {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, remote: false }),
        signal: request.signal,
      })
      if (response.status === 422)
        return fail('Внеси текст на македонска кирилица со најмногу 180 знаци.')
      if (!response.ok || response.headers.get('X-Glas-Provider') !== 'local') return fail()
      const blob = await response.blob()
      if (current !== playback) return
      url = URL.createObjectURL(blob)
      audio.src = url
    }
    audio.playbackRate = rate
    await audio.play()
  }
  start().catch((error) => {
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      fail('Дозволи звук во прелистувачот и притисни повторно.')
    } else fail()
  })
}

export function pauseSpeech(onStateChange: StateChange) {
  if (!current) return
  current.pause()
  onStateChange('paused')
}

export function resumeSpeech(onStateChange: StateChange) {
  if (!current) return
  current.resume()
  onStateChange('speaking')
}

export function stopSpeech(onStateChange: StateChange) {
  current?.stop()
  onStateChange('idle')
}
