import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { MIN_SAMPLES_PER_PHRASE } from '../constants/phrases';
import { checkBackendHealth } from '../services/backendClient';
import {
  clearAllStoredData,
  createOrUpdateProfile,
  DEFAULT_SETTINGS,
  loadPhrases,
  loadProfile,
  loadSamples,
  loadSettings,
  savePhrases,
  saveSamples,
  saveSettings,
} from '../services/storage';
import type {
  AppSettings,
  AudioSample,
  BackendHealth,
  PageRoute,
  Phrase,
  SpeechProfile,
  ToastNotification,
} from '../types';

interface AppContextValue {
  currentRoute: PageRoute;
  navigate: (route: PageRoute) => void;
  profile: SpeechProfile | null;
  saveUserProfile: (name: string) => void;
  phrases: Phrase[];
  addPhrase: (text: string) => { ok: boolean; error?: string };
  removePhrase: (phraseId: string) => void;
  samples: AudioSample[];
  addSample: (sample: AudioSample) => Promise<{ ok: boolean; error?: string }>;
  deleteSample: (sampleId: string) => void;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetAllData: () => void;
  toasts: ToastNotification[];
  notify: (type: ToastNotification['type'], title: string, message?: string) => void;
  dismissToast: (id: string) => void;
  backendHealth: BackendHealth;
  refreshBackendHealth: () => Promise<void>;
  trainingStats: {
    totalPhrases: number;
    completedPhrases: number;
    totalSamples: number;
    targetSamples: number;
    percentComplete: number;
  };
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [currentRoute, setCurrentRoute] = useState<PageRoute>('home');
  const [profile, setProfile] = useState<SpeechProfile | null>(() => loadProfile());
  const [phrases, setPhrases] = useState<Phrase[]>(() => loadPhrases());
  const [samples, setSamples] = useState<AudioSample[]>(() => loadSamples());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [backendHealth, setBackendHealth] = useState<BackendHealth>({
    reachable: false,
    gateway: false,
    message: 'Проверка на поврзување со серверот...',
  });
  // Sync accessibility attributes onto <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-text-size', settings.textSize);
    document.documentElement.setAttribute(
      'data-high-contrast',
      settings.highContrast ? 'true' : 'false'
    );
  }, [settings.textSize, settings.highContrast]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastNotification['type'], title: string, message?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const refreshBackendHealth = useCallback(async () => {
    const status = await checkBackendHealth();
    setBackendHealth(status);
  }, []);

  useEffect(() => {
    void refreshBackendHealth();
  }, [refreshBackendHealth]);

  const navigate = useCallback((route: PageRoute) => {
    setCurrentRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const saveUserProfile = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) {
        notify('error', 'Внесете име', 'Името на говорниот профил не смее да биде празно.');
        return;
      }
      const next = createOrUpdateProfile(clean, profile);
      setProfile(next);
      notify('success', 'Профилот е зачуван', `Активен говорен профил: „${next.name}“`);
    },
    [notify, profile]
  );

  const addPhrase = useCallback(
    (text: string): { ok: boolean; error?: string } => {
      const clean = text.trim();
      if (!clean) {
        return { ok: false, error: 'Внесете збор или фраза.' };
      }
      const duplicate = phrases.some(
        (p) => p.text.toLocaleLowerCase('mk') === clean.toLocaleLowerCase('mk')
      );
      if (duplicate) {
        return { ok: false, error: 'Оваа фраза веќе постои во листата.' };
      }
      const newPhrase: Phrase = {
        id: `phrase-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: clean,
        category: 'custom',
        isDefault: false,
        createdAt: new Date().toISOString(),
      };
      const next = [...phrases, newPhrase];
      const res = savePhrases(next);
      if (!res.ok) {
        notify('error', 'Грешка при зачувување', res.error);
        return res;
      }
      setPhrases(next);
      notify('success', 'Додадена нова фраза', `„${clean}“ е подготвена за снимање.`);
      return { ok: true };
    },
    [notify, phrases]
  );

  const removePhrase = useCallback(
    async (phraseId: string) => {
      const target = phrases.find((p) => p.id === phraseId);
      const nextPhrases = phrases.filter((p) => p.id !== phraseId);
      const nextSamples = samples.filter((s) => s.phraseId !== phraseId);
      const res = await saveSamples(nextSamples);
      if (!res.ok) return notify('error', 'Не успеа бришењето', res.error);
      savePhrases(nextPhrases);
      setPhrases(nextPhrases);
      setSamples(nextSamples);
      if (target) {
        notify('info', 'Фразата е отстранета', `„${target.text}“ и нејзините снимки се избришани.`);
      }
    },
    [notify, phrases, samples]
  );

  const addSample = useCallback(
    async (sample: AudioSample) => {
      const next = [...samples, sample];
      const res = await saveSamples(next);
      if (!res.ok) {
        notify('error', 'Не може да се зачува снимката', res.error);
        return res;
      }
      setSamples(next);
      return res;
    },
    [notify, samples]
  );

  const deleteSample = useCallback(
    async (sampleId: string) => {
      const next = samples.filter((s) => s.id !== sampleId);
      const res = await saveSamples(next);
      if (!res.ok) return notify('error', 'Не успеа бришењето', res.error);
      setSamples(next);
      notify('info', 'Снимката е избришана');
    },
    [notify, samples]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      const next = { ...settings, ...patch };
      saveSettings(next);
      setSettings(next);
    },
    [settings]
  );

  const resetAllData = useCallback(async () => {
    try {
      await clearAllStoredData();
    } catch {
      notify('error', 'Не успеа бришењето на податоците.');
      return;
    }
    const freshPhrases = loadPhrases();
    setProfile(null);
    setPhrases(freshPhrases);
    setSamples([]);
    setSettings(DEFAULT_SETTINGS);
    notify('info', 'Податоците се ресетирани', 'Сите профили и аудио снимки се избришани.');
  }, [notify]);

  const trainingStats = useMemo(() => {
    const countsByPhrase = new Map<string, number>();
    for (const s of samples) {
      countsByPhrase.set(s.phraseId, (countsByPhrase.get(s.phraseId) ?? 0) + 1);
    }

    let completedPhrases = 0;
    let cappedProgressSamples = 0;
    for (const p of phrases) {
      const count = countsByPhrase.get(p.id) ?? 0;
      if (count >= MIN_SAMPLES_PER_PHRASE) completedPhrases += 1;
      cappedProgressSamples += Math.min(count, MIN_SAMPLES_PER_PHRASE);
    }

    const targetSamples = phrases.length * MIN_SAMPLES_PER_PHRASE;
    const percentComplete =
      targetSamples > 0 ? Math.round((cappedProgressSamples / targetSamples) * 100) : 0;

    return {
      totalPhrases: phrases.length,
      completedPhrases,
      totalSamples: samples.length,
      targetSamples,
      percentComplete,
    };
  }, [phrases, samples]);

  const value: AppContextValue = {
    currentRoute,
    navigate,
    profile,
    saveUserProfile,
    phrases,
    addPhrase,
    removePhrase,
    samples,
    addSample,
    deleteSample,
    settings,
    updateSettings,
    resetAllData,
    toasts,
    notify,
    dismissToast,
    backendHealth,
    refreshBackendHealth,
    trainingStats,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
