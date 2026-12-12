import type { AudioSample } from '../types'
import { extractAcousticFingerprint, hasSpeech } from './acousticMatcher'
import type { RecordedAudioResult } from './audioRecorder'
import { recognizeWithBackendMoonshine } from './backendClient'

// Both recording screens must store the same evidence for later matching.
export async function createSample(
  phraseId: string,
  recording: RecordedAudioResult,
): Promise<AudioSample> {
  const fingerprint = await extractAcousticFingerprint(recording.blob)
  if (!hasSpeech(fingerprint)) {
    throw new Error('Не слушнав доволно јасен говор. Сними ја фразата повторно.')
  }
  const recognition = await recognizeWithBackendMoonshine(recording.blob)
  if (!recognition.speech_detected) throw new Error('Не слушнав доволно јасен говор. Сними повторно.')
  return {
    id: `sample-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    phraseId,
    audioDataUrl: recording.dataUrl,
    mimeType: recording.mimeType,
    durationMs: recording.durationMs,
    createdAt: new Date().toISOString(),
    fingerprint,
    asrTranscript: recognition?.transcript?.trim() || undefined,
  }
}
