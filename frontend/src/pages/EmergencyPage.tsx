import { AlertTriangle, ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EMERGENCY_PHRASES, type EmergencyPhraseItem } from '../constants/phrases';
import { useApp } from '../context/AppContext';
import { pendingSpeechLabel, speakText, stopSpeech, type TtsPlaybackState } from '../services/tts';

export function EmergencyPage() {
  const { settings, notify } = useApp();
  const [activePhrase, setActivePhrase] = useState<EmergencyPhraseItem | null>(null);
  const [ttsState, setTtsState] = useState<TtsPlaybackState>('idle');
  const pendingSpeech = pendingSpeechLabel(ttsState);

  useEffect(() => {
    return () => {
      stopSpeech(setTtsState);
    };
  }, []);

  const triggerEmergencyPhrase = (item: EmergencyPhraseItem) => {
    setActivePhrase(item);
    speakText(item.text, { rate: Math.max(0.8, settings.speechRate) }, {
      onStateChange: setTtsState,
      onError: (msg) => notify('warning', 'Гласовен излез', msg),
    });
  };

  const closeDisplay = () => {
    stopSpeech(setTtsState);
    setActivePhrase(null);
  };

  return (
    <div className="space-y-6 pb-12 animate-page-enter">
      <div
        className="flex flex-col justify-between gap-4 rounded-3xl border-2 p-6 sm:flex-row sm:items-center"
        style={{
          backgroundColor: 'var(--bg-accent-soft)',
          borderColor: 'var(--brand-red)',
        }}
      >
        <div className="flex items-start gap-4">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: 'var(--brand-red)' }}
          >
            <AlertTriangle className="h-8 w-8" />
          </div>
          <div>
            <h1
              className="font-display text-2xl font-extrabold sm:text-3xl"
              style={{ color: 'var(--text-primary)' }}
            >
              Режим за итна комуникација
            </h1>
            <p className="mt-1 text-base" style={{ color: 'var(--text-secondary)' }}>
              Притиснете кое било копче за веднаш да се прикаже пораката со големи букви и да се
              прочита на глас. Пораките може да се слушнат и без интернет.
            </p>
          </div>
        </div>
      </div>

      {/* High contrast emergency grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {EMERGENCY_PHRASES.map((item) => {
          const isCritical = item.priority === 'critical';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => triggerEmergencyPhrase(item)}
              className="flex min-h-[140px] flex-col items-start justify-between rounded-3xl border-2 p-6 text-left shadow-sm transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: isCritical ? 'var(--brand-red)' : 'var(--bg-surface)',
                borderColor: isCritical ? 'var(--brand-red)' : 'var(--border-strong)',
                color: isCritical ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              <span className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">
                {item.text}
              </span>
              <div className="mt-4 flex w-full items-center justify-between gap-2">
                <span
                  className="text-sm font-medium"
                  style={{
                    color: isCritical ? 'rgba(255,255,255,0.9)' : 'var(--text-secondary)',
                  }}
                >
                  {item.description}
                </span>
                <Volume2 className="h-6 w-6 shrink-0" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Fullscreen ultra-high-contrast display overlay */}
      {activePhrase && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-between bg-zinc-950 p-6 text-white sm:p-10"
          role="dialog"
          aria-modal="true"
          aria-label={`Итна порака: ${activePhrase.text}`}
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={closeDisplay}
              className="inline-flex min-h-[54px] items-center gap-2 rounded-2xl border-2 border-white/40 bg-white/10 px-5 py-3 text-base font-bold text-white hover:bg-white/20"
            >
              <ArrowLeft className="h-5 w-5" />
              <span>Назад</span>
            </button>

            <span className="rounded-full bg-red-600 px-4 py-1.5 text-sm font-extrabold uppercase tracking-wider text-white">
              Итна порака — Покажи го екранот
            </span>
          </div>

          <div className="my-auto flex flex-col items-center justify-center py-8 text-center">
            <p className="font-display text-5xl font-extrabold leading-tight tracking-tight text-white sm:text-7xl lg:text-8xl">
              {activePhrase.text}
            </p>
            <p className="mt-6 max-w-2xl text-xl text-zinc-300 sm:text-2xl">
              {activePhrase.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              disabled={!!pendingSpeech}
              onClick={() => triggerEmergencyPhrase(activePhrase)}
              className="inline-flex min-h-[64px] items-center gap-3 rounded-full bg-red-600 px-8 py-4 text-xl font-extrabold text-white shadow-lg hover:bg-red-500"
            >
              <Volume2 className="h-7 w-7" />
              <span aria-live="polite">{pendingSpeech ?? 'Повтори на глас'}</span>
            </button>

            {ttsState !== 'idle' && (
              <button
                type="button"
                onClick={() => stopSpeech(setTtsState)}
                className="inline-flex min-h-[64px] items-center gap-3 rounded-full border-2 border-white/40 bg-white/10 px-7 py-4 text-lg font-bold text-white"
              >
                <VolumeX className="h-6 w-6" />
                <span>Запри говор</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
