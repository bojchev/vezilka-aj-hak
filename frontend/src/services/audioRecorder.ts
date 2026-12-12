export interface RecordedAudioResult {
  blob: Blob;
  dataUrl: string;
  mimeType: string;
  durationMs: number;
}

export type MicrophonePermissionErrorCode =
  | 'unsupported'
  | 'denied'
  | 'not-found'
  | 'busy'
  | 'unknown';

export class MicrophoneError extends Error {
  code: MicrophonePermissionErrorCode;

  constructor(code: MicrophonePermissionErrorCode, message: string) {
    super(message);
    this.name = 'MicrophoneError';
    this.code = code;
  }
}

export function mapGetUserMediaError(err: unknown): MicrophoneError {
  if (err instanceof MicrophoneError) return err;

  const domErr = err as { name?: string; message?: string };
  const name = domErr?.name ?? '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return new MicrophoneError(
      'denied',
      'Дозволата за микрофон е одбиена. Отворете ги поставките за локација во прелистувачот (иконата до адресата) и дозволете пристап до микрофонот.'
    );
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return new MicrophoneError(
      'not-found',
      'Не е пронајден активен микрофон на овој уред. Проверете дали микрофонот е правилно поврзан.'
    );
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return new MicrophoneError(
      'busy',
      'Микрофонот моментално не е достапен или го користи друга апликација.'
    );
  }
  return new MicrophoneError(
    'unknown',
    'Не можеше да се стартува снимањето преку микрофон. Обидете се повторно.'
  );
}

function getSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Неуспешно читање на аудио снимката.'));
      }
    };
    reader.onerror = () => reject(new Error('Неуспешно конвертирање на аудио снимката.'));
    reader.readAsDataURL(blob);
  });
}

export interface ActiveRecordingSession {
  stop: () => Promise<RecordedAudioResult>;
  cancel: () => void;
}

/**
 * Starts a real microphone recording using MediaRecorder API and streams
 * live normalized amplitude bars (0..1) via Web Audio AnalyserNode.
 */
export async function startMicrophoneRecording(
  onLevels: (levels: number[], rmsLevel: number) => void,
  barCount = 28
): Promise<ActiveRecordingSession> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new MicrophoneError(
      'unsupported',
      'Овој прелистувач не поддржува снимање аудио преку MediaDevices API.'
    );
  }
  if (typeof MediaRecorder === 'undefined') {
    throw new MicrophoneError(
      'unsupported',
      'Овој прелистувач не поддржува MediaRecorder API.'
    );
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    throw mapGetUserMediaError(err);
  }

  const mimeType = getSupportedMimeType();
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType })
    : new MediaRecorder(stream);

  const chunks: BlobPart[] = [];
  const startedAt = performance.now();

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  // Web Audio analyser for real-time sound wave animation
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.72;
  source.connect(analyser);

  const freqData = new Uint8Array(analyser.frequencyBinCount);
  let rafId = 0;
  let stopped = false;

  const tick = () => {
    if (stopped) return;
    analyser.getByteFrequencyData(freqData);

    const bars: number[] = [];
    const usableBins = Math.min(freqData.length, 64);
    const step = Math.max(1, Math.floor(usableBins / barCount));

    let energySum = 0;
    for (let i = 0; i < barCount; i++) {
      let sum = 0;
      const start = i * step;
      for (let j = 0; j < step && start + j < usableBins; j++) {
        sum += freqData[start + j];
      }
      const avg = sum / step / 255;
      energySum += avg;
      bars.push(Math.min(1, Math.max(0.06, avg * 1.45)));
    }

    onLevels(bars, energySum / barCount);
    rafId = requestAnimationFrame(tick);
  };

  recorder.start(100);
  rafId = requestAnimationFrame(tick);

  const cleanup = () => {
    stopped = true;
    cancelAnimationFrame(rafId);
    stream.getTracks().forEach((t) => t.stop());
    if (audioCtx.state !== 'closed') {
      void audioCtx.close().catch(() => undefined);
    }
  };

  return {
    stop: () =>
      new Promise<RecordedAudioResult>((resolve, reject) => {
        if (recorder.state === 'inactive') {
          cleanup();
          reject(new Error('Снимањето веќе е завршено.'));
          return;
        }

        recorder.onstop = async () => {
          const durationMs = Math.max(100, Math.round(performance.now() - startedAt));
          cleanup();
          const finalType = recorder.mimeType || mimeType || 'audio/webm';
          const blob = new Blob(chunks, { type: finalType });
          if (blob.size === 0) {
            reject(new Error('Снимката е празна. Обидете се повторно.'));
            return;
          }
          try {
            const dataUrl = await blobToDataUrl(blob);
            resolve({ blob, dataUrl, mimeType: finalType, durationMs });
          } catch (e) {
            reject(e);
          }
        };

        recorder.onerror = () => {
          cleanup();
          reject(new Error('Настана грешка за време на снимањето.'));
        };

        recorder.stop();
      }),
    cancel: () => {
      if (recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
      cleanup();
    },
  };
}
