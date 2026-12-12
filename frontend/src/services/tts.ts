export type TtsPlaybackState = 'idle' | 'speaking' | 'paused'
type StateChange = (state: TtsPlaybackState) => void

interface SpeakCallbacks {
  onStateChange: StateChange
  onError?: (message: string) => void
}

let current: {
  audio: HTMLAudioElement
  paused: boolean
  finish: () => void
  fail: () => void
} | null = null

export function speakText(text: string, options: { rate?: number }, callbacks: SpeakCallbacks) {
  if (!text.trim()) return
  current?.finish()
  const audio = new Audio()
  const request = new AbortController()
  let url: string | undefined
  const timer = window.setTimeout(() => request.abort(), 40000)
  const finish = () => {
    if (current?.audio !== audio) return
    current = null
    clearTimeout(timer)
    request.abort()
    audio.pause()
    if (url) URL.revokeObjectURL(url)
    callbacks.onStateChange('idle')
  }
  const fail = () => {
    if (current?.audio !== audio) return
    finish()
    callbacks.onError?.('Читањето преку LiteLLM не успеа. Провери ја врската и обиди се повторно.')
  }
  current = { audio, paused: false, finish, fail }
  audio.onended = finish
  audio.onerror = fail
  callbacks.onStateChange('speaking')

  async function start() {
    const response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.trim(), remote: true }),
      signal: request.signal,
    })
    if (!response.ok || response.headers.get('X-Glas-Provider') !== 'vezilka') throw new Error()
    const blob = await response.blob()
    clearTimeout(timer)
    if (current?.audio !== audio) return
    url = URL.createObjectURL(blob)
    audio.src = url
    audio.playbackRate = options.rate ?? 0.92
    if (!current.paused) await audio.play()
  }
  start().catch(fail)
}

export function pauseSpeech(onStateChange: StateChange) {
  if (!current) return
  current.paused = true
  current.audio.pause()
  onStateChange('paused')
}

export function resumeSpeech(onStateChange: StateChange) {
  if (!current) return
  current.paused = false
  if (current.audio.src) current.audio.play().catch(current.fail)
  onStateChange('speaking')
}

export function stopSpeech(onStateChange: StateChange) {
  current?.finish()
  onStateChange('idle')
}
