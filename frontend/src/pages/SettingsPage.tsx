import {
  Cpu,
  Eye,
  RefreshCw,
  Trash2,
  Type,
  Volume2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { estimateStorageUsageKB } from '../services/storage';
import { pendingSpeechLabel, speakText, stopSpeech, type TtsPlaybackState } from '../services/tts';
import type { TextSizeScale } from '../types';

export function SettingsPage() {
  const {
    settings,
    updateSettings,
    backendHealth,
    refreshBackendHealth,
    resetAllData,
    samples,
    notify,
  } = useApp();

  const [confirmReset, setConfirmReset] = useState(false);
  const [ttsState, setTtsState] = useState<TtsPlaybackState>('idle');
  const pendingSpeech = pendingSpeechLabel(ttsState);
  useEffect(() => () => stopSpeech(setTtsState), []);
  const storageKB = estimateStorageUsageKB();

  const textSizeOptions: { value: TextSizeScale; label: string; hint: string }[] = [
    { value: 'normal', label: 'Нормална', hint: 'Стандардна големина' },
    { value: 'large', label: 'Голема', hint: 'Поголеми букви и копчиња' },
    { value: 'xlarge', label: 'Многу голема', hint: 'Максимална читливост' },
  ];

  const handleTestVoice = () => {
    speakText(
      'Здраво, ова е тест на гласот од апликацијата Глас.',
      {
        rate: settings.speechRate,
      },
      {
        onStateChange: setTtsState,
        onError: (msg) => notify('error', 'Грешка при тест', msg),
      }
    );
  };

  return (
    <div className="space-y-8 pb-12 animate-page-enter">
      <div className="space-y-2">
        <h1
          className="font-display text-3xl font-extrabold sm:text-4xl"
          style={{ color: 'var(--text-primary)' }}
        >
          Поставки и пристапност
        </h1>
        <p className="max-w-2xl text-base" style={{ color: 'var(--text-secondary)' }}>
          Прилагодете ги приказот, контрастот и гласот за читање.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Accessibility: Text size & High contrast */}
        <section className="glas-card space-y-6 p-6">
          <div className="flex items-center gap-3">
            <Type className="h-6 w-6" style={{ color: 'var(--brand-red)' }} />
            <h2 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
              Големина на букви
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {textSizeOptions.map((opt) => {
              const active = settings.textSize === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateSettings({ textSize: opt.value })}
                  className="flex min-h-[72px] flex-col justify-between rounded-2xl border p-3.5 text-left transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--bg-accent-soft)' : 'var(--bg-surface-muted)',
                    borderColor: active ? 'var(--brand-red)' : 'var(--border-subtle)',
                  }}
                >
                  <span className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    {opt.label}
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {opt.hint}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center justify-between gap-4 rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--bg-page)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-start gap-3">
              <Eye className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--brand-red)' }} />
              <div>
                <p className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                  Режим со висок контраст
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Темна позадина со силни контури и зголемен контраст за подобра видливост.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.highContrast}
              onClick={() => updateSettings({ highContrast: !settings.highContrast })}
              className="min-h-[44px] shrink-0 rounded-full px-5 text-sm font-bold text-white"
              style={{
                backgroundColor: settings.highContrast ? 'var(--brand-red)' : '#71717A',
              }}
            >
              {settings.highContrast ? 'Вклучен' : 'Исклучен'}
            </button>
          </div>
        </section>

        {/* TTS Settings */}
        <section className="glas-card space-y-5 p-6">
          <div className="flex items-center gap-3">
            <Volume2 className="h-6 w-6" style={{ color: 'var(--brand-red)' }} />
            <h2 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
              Претворање текст во говор (TTS)
            </h2>
          </div>

          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Глас чита на македонски со готови снимки, македонски глас на уредот или OmniVoice преку VEZILKA LiteLLM.
          </p>

          <label className="block space-y-2">
            <div className="flex items-center justify-between text-sm font-semibold">
              <span style={{ color: 'var(--text-secondary)' }}>Брзина на говорот</span>
              <span style={{ color: 'var(--text-primary)' }}>{settings.speechRate.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.65"
              max="1.25"
              step="0.05"
              value={settings.speechRate}
              onChange={(e) => updateSettings({ speechRate: Number(e.target.value) })}
              className="w-full accent-red-600"
            />
          </label>

          <button
            type="button"
            onClick={ttsState === 'idle' ? handleTestVoice : () => stopSpeech(setTtsState)}
            className="glas-btn-primary inline-flex min-h-[48px] items-center gap-2 rounded-full px-6 text-sm font-bold"
          >
            <Volume2 className="h-4 w-4" />
            <span aria-live="polite">{pendingSpeech ? pendingSpeech + ' · Запри' : ttsState === 'speaking' ? 'Запри' : 'Тестирај глас'}</span>
          </button>
        </section>

        {/* Recognition Engine */}
        <section className="glas-card space-y-5 p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <Cpu className="h-6 w-6" style={{ color: 'var(--brand-red)' }} />
              <h2 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
                Мотор за препознавање
              </h2>
            </div>

            <button
              type="button"
              onClick={() => void refreshBackendHealth()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-xs font-bold"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Освежи статус</span>
            </button>
          </div>

          <div
            className="space-y-2 rounded-2xl border p-4 text-sm"
            style={{
              backgroundColor: 'var(--bg-page)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <p className="font-bold" style={{ color: 'var(--text-primary)' }}>
              VEZILKA LiteLLM · {backendHealth.gateway ? 'Поставен клуч' : 'Недостапен'}
            </p>
            <p role="status">{backendHealth.message}</p>
            <p>Moonshine ги препознава новите снимки од обуката и комуникацијата.
              За препознавање и за OmniVoice е потребен интернет.</p>
          </div>
        </section>

        {/* Storage & Reset */}
        <section className="glas-card flex flex-col justify-between space-y-5 p-6">
          <div className="space-y-2">
            <h2 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
              Локални податоци
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Профилот и снимките се зачувуваат во прелистувачот. Новите снимки се испраќаат до VEZILKA LiteLLM за препознавање. Кога нема готова снимка и гласот на уредот е недостапен, текстот се испраќа до VEZILKA LiteLLM за читање.
            </p>
            <div
              className="mt-3 rounded-2xl border p-4 text-sm"
              style={{
                backgroundColor: 'var(--bg-page)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <p style={{ color: 'var(--text-primary)' }}>
                Зачувани снимки: <strong>{samples.length}</strong> · Искористен простор:{' '}
                <strong>{storageKB} KB</strong>
              </p>
            </div>
          </div>

          <div className="pt-2">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border px-5 text-sm font-bold transition-colors hover:bg-red-50"
                style={{
                  borderColor: 'var(--brand-red)',
                  color: 'var(--brand-red)',
                }}
              >
                <Trash2 className="h-4 w-4" />
                <span>Избриши ги сите локални податоци</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    resetAllData();
                    setConfirmReset(false);
                  }}
                  className="glas-btn-primary min-h-[46px] rounded-full px-5 text-sm font-bold"
                >
                  Потврди бришење
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[46px] rounded-full border px-5 text-sm font-bold"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Откажи
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
