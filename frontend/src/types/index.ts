export type PageRoute =
  | 'home'
  | 'profile'
  | 'training'
  | 'communicate'
  | 'emergency'
  | 'settings';

export type TextSizeScale = 'normal' | 'large' | 'xlarge';

export interface AcousticFingerprint {
  version?: string;
  /** Frame-level normalized log-energy spectral vectors. */
  frames: number[][];
  /** Active speech duration in milliseconds (after silence trimming) */
  activeDurationMs: number;
  /** Peak RMS energy for signal quality feedback */
  peakEnergy: number;
}

export interface AudioSample {
  id: string;
  phraseId: string;
  audioDataUrl: string;
  mimeType: string;
  durationMs: number;
  createdAt: string;
  fingerprint?: AcousticFingerprint;
  /** Transcript produced by vezilka-moonshine-base-mk on this training sample (for personalized adaptation) */
  asrTranscript?: string;
}

export interface Phrase {
  id: string;
  text: string;
  category: 'essential' | 'custom';
  isDefault: boolean;
  createdAt: string;
}

export interface SpeechProfile {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  textSize: TextSizeScale;
  highContrast: boolean;
  speechRate: number;
}

export interface ToastNotification {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

export interface BackendHealth {
  reachable: boolean;
  gateway: boolean;
  message: string;
}
