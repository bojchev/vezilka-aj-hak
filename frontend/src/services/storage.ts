import { extractAcousticFingerprint, FINGERPRINT_VERSION } from './acousticMatcher'
import { restoreProfile } from './restore'
import { DEFAULT_TRAINING_PHRASES } from '../constants/phrases'
import type { AppSettings, AudioSample, Phrase, SpeechProfile } from '../types'

const KEYS = {
  PROFILE: 'glas_profile_v1',
  PHRASES: 'glas_phrases_v1',
  SAMPLES: 'glas_samples_v1',
  SETTINGS: 'glas_settings_v1',
} as const

export const DEFAULT_SETTINGS: AppSettings = {
  textSize: 'normal',
  highContrast: false,
  speechRate: 0.92,
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function safeWrite<T>(key: string, value: T): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return { ok: true }
  } catch (err) {
    if (err instanceof DOMException && (err.name === 'QuotaExceededError' || err.code === 22)) {
      return {
        ok: false,
        error:
          'Локалната меморија (LocalStorage) е полна. Избришете некои постари снимки во „Мој профил“.',
      }
    }
    return {
      ok: false,
      error: 'Не успеа зачувувањето на податоците во прелистувачот.',
    }
  }
}

export function loadProfile(): SpeechProfile | null {
  return safeRead<SpeechProfile | null>(KEYS.PROFILE, null)
}

export function saveProfile(profile: SpeechProfile): { ok: boolean; error?: string } {
  return safeWrite(KEYS.PROFILE, profile)
}

export function createOrUpdateProfile(name: string, existing?: SpeechProfile | null): SpeechProfile {
  const now = new Date().toISOString()
  const cleanName = name.trim()
  const profile: SpeechProfile = existing
    ? { ...existing, name: cleanName, updatedAt: now }
    : {
        id: `profile-${Date.now()}`,
        name: cleanName,
        createdAt: now,
        updatedAt: now,
      }
  saveProfile(profile)
  return profile
}

export function loadPhrases(): Phrase[] {
  const stored = safeRead<Phrase[] | null>(KEYS.PHRASES, null)
  if (stored && Array.isArray(stored) && stored.length > 0) {
    return stored
  }
  const now = new Date().toISOString()
  const seeded: Phrase[] = DEFAULT_TRAINING_PHRASES.map((p) => ({
    ...p,
    createdAt: now,
  }))
  safeWrite(KEYS.PHRASES, seeded)
  return seeded
}

export function savePhrases(phrases: Phrase[]): { ok: boolean; error?: string } {
  return safeWrite(KEYS.PHRASES, phrases)
}

// Larger libraries from the newer UI may exceed the localStorage quota.
let db: IDBDatabase | undefined
let useIndexedDB = false
let sessionSamples: AudioSample[] | undefined
const SAMPLE_KEY = 'simple-samples'

function transaction<T>(
  operation: (store: IDBObjectStore) => IDBRequest<T>,
  mode: IDBTransactionMode = 'readonly',
) {
  return new Promise<T>((resolve, reject) => {
    const tx = db!.transaction('personal', mode)
    const request = operation(tx.objectStore('personal'))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error)
  })
}

// Rebuild only derived features. Never send saved recordings to the server.
export async function prepareStorage() {
  await openProfile()
  const samples = loadSamples()
  let changed = false
  for (const sample of samples) {
    if (sample.fingerprint?.version === FINGERPRINT_VERSION) continue
    try {
      if (!sample.audioDataUrl.startsWith('data:audio/')) continue
      const blob = await (await fetch(sample.audioDataUrl)).blob()
      sample.fingerprint = await extractAcousticFingerprint(blob)
      changed = true
    } catch {
      // A corrupt clip must not prevent the rest of the profile from opening.
      sample.fingerprint = undefined
    }
  }
  if (changed) await saveSamples(samples)
  // Keep the rebuilt features available even if the storage quota is exhausted.
  sessionSamples = samples
}

async function openProfile() {
  // Retire old presentation preferences without resetting accessibility or voice settings.
  localStorage.removeItem('glas_demo_progress_v1')
  const settings = safeRead<Record<string, unknown> | null>(KEYS.SETTINGS, null)
  if (
    settings &&
    typeof settings === 'object' &&
    ['demoModeEnabled', 'useLiteLLM', 'preferredVoiceURI'].some((k) => k in settings)
  ) {
    delete settings.demoModeEnabled
    delete settings.useLiteLLM
    delete settings.preferredVoiceURI
    safeWrite(KEYS.SETTINGS, settings)
  }

  if (!window.indexedDB) return
  db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('glas', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('personal')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  if (loadProfile() || localStorage.getItem(KEYS.SAMPLES)) {
    sessionSamples = await transaction((store) => store.get(SAMPLE_KEY))
    useIndexedDB = sessionSamples !== undefined
    return
  }
  const previous = await transaction((store) => store.get('profile'))
  if (!previous?.profile) return
  const restored = await restoreProfile(previous, loadPhrases())
  if (!restored) return
  await transaction((store) => store.put(restored.samples, SAMPLE_KEY), 'readwrite')
  if (!savePhrases(restored.phrases).ok || !saveProfile(restored.profile).ok) {
    throw new Error('Storage full')
  }
  useIndexedDB = true
  sessionSamples = restored.samples
}

export function loadSamples(): AudioSample[] {
  return sessionSamples ?? safeRead<AudioSample[]>(KEYS.SAMPLES, [])
}

export async function saveSamples(samples: AudioSample[]): Promise<{ ok: boolean; error?: string }> {
  if (!useIndexedDB) {
    const result = safeWrite(KEYS.SAMPLES, samples)
    if (result.ok) sessionSamples = samples
    return result
  }
  try {
    await transaction((store) => store.put(samples, SAMPLE_KEY), 'readwrite')
    sessionSamples = samples
    return { ok: true }
  } catch {
    return { ok: false, error: 'Не успеа зачувувањето на снимките.' }
  }
}

export function loadSettings(): AppSettings {
  const stored = safeRead<Partial<AppSettings>>(KEYS.SETTINGS, {})
  return { ...DEFAULT_SETTINGS, ...stored }
}

export function saveSettings(settings: AppSettings): { ok: boolean; error?: string } {
  return safeWrite(KEYS.SETTINGS, settings)
}

export async function clearAllStoredData() {
  if (db) await transaction((store) => store.clear(), 'readwrite')
  useIndexedDB = false
  sessionSamples = undefined
  localStorage.removeItem('glas_settings_v2')
  Object.values(KEYS).forEach((key) => {
    localStorage.removeItem(key)
  })
}

export function estimateStorageUsageKB(): number {
  let totalBytes = useIndexedDB ? JSON.stringify(sessionSamples ?? []).length * 2 : 0
  Object.values(KEYS).forEach((key) => {
    const val = localStorage.getItem(key)
    if (val) totalBytes += val.length * 2
  })
  return Math.round(totalBytes / 1024)
}
