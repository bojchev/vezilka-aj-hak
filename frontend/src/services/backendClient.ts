import type { BackendHealth } from '../types'
import { convertBlobToWav16k } from './audioWav'

export async function checkBackendHealth(): Promise<BackendHealth> {
  try {
    const response = await fetch('/api/health', { signal: AbortSignal.timeout(5000) })
    if (!response.ok) throw new Error()
    const data = await response.json()
    return { reachable: true, gateway: data.gateway === true, message: data.message }
  } catch {
    return { reachable: false, gateway: false, message: 'Серверот на Глас е недостапен.' }
  }
}

export interface MoonshineRecognizeResponse {
  transcript: string | null
  speech_detected: boolean
  confidence: number | null
  provider?: 'vezilka'
}

export async function recognizeWithBackendMoonshine(
  audioBlob: Blob,
): Promise<MoonshineRecognizeResponse> {
  const form = new FormData()
  form.append('audio', await convertBlobToWav16k(audioBlob), 'speech.wav')
  form.append('remote', 'true')
  try {
    const response = await fetch('/api/recognize', {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(25000),
    })
    if (!response.ok) throw new Error()
    const data: MoonshineRecognizeResponse = await response.json()
    if (data.speech_detected !== false && data.provider !== 'vezilka') throw new Error()
    return data
  } catch {
    throw new Error('Препознавањето преку LiteLLM е недостапно. Провери ја врската и обиди се повторно.')
  }
}
