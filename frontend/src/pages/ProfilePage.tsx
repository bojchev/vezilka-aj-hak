import {
  AlertCircle,
  ArrowRight,
  Eye,
  Mic,
  Plus,
  Square,
  Trash2,
  Type,
  User,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AudioPlayerRow } from '../components/AudioPlayerRow';
import { WaveformVisualizer } from '../components/WaveformVisualizer';
import { MIN_SAMPLES_PER_PHRASE } from '../constants/phrases';
import { useApp } from '../context/AppContext';
import { createSample } from '../services/enrollment';
import {
  MicrophoneError,
  startMicrophoneRecording,
  type ActiveRecordingSession,
} from '../services/audioRecorder';
import type { TextSizeScale } from '../types';

const IDLE_BARS = new Array<number>(24).fill(0.14);

export function ProfilePage() {
  const {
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
    notify,
    navigate,
  } = useApp();

  const [nameInput, setNameInput] = useState(profile?.name ?? '');
  const [newPhraseText, setNewPhraseText] = useState('');
  const [recordingPhraseId, setRecordingPhraseId] = useState<string | null>(null);
  const [isSavingSample, setIsSavingSample] = useState(false);
  const [levels, setLevels] = useState<number[]>(IDLE_BARS);
  const [micError, setMicError] = useState<string | null>(null);
  const sessionRef = useRef<ActiveRecordingSession | null>(null);

  useEffect(() => {
    if (profile && !nameInput) setNameInput(profile.name);
  }, [profile, nameInput]);

  useEffect(() => {
    return () => {
      sessionRef.current?.cancel();
    };
  }, []);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    saveUserProfile(nameInput);
  };

  const handleCreatePhrase = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addPhrase(newPhraseText);
    if (res.ok) {
      setNewPhraseText('');
    } else if (res.error) {
      notify('warning', 'Проверка', res.error);
    }
  };

  const startReRecord = async (phraseId: string) => {
    if (recordingPhraseId || isSavingSample) return;
    setMicError(null);
    try {
      const session = await startMicrophoneRecording((bars) => setLevels(bars), 24);
      sessionRef.current = session;
      setRecordingPhraseId(phraseId);
    } catch (err) {
      const msg =
        err instanceof MicrophoneError
          ? err.message
          : 'Не можеше да се вклучи микрофонот.';
      setMicError(msg);
      notify('error', 'Грешка со микрофон', msg);
    }
  };

  const stopReRecord = async () => {
    const session = sessionRef.current;
    const phraseId = recordingPhraseId;
    if (!session || !phraseId) return;

    setIsSavingSample(true);
    setRecordingPhraseId(null);
    setLevels(IDLE_BARS);

    try {
      const recorded = await session.stop();
      sessionRef.current = null;
      const sample = await createSample(phraseId, recorded);
      const res = await addSample(sample);
      if (res.ok) {
        const phraseText = phrases.find((p) => p.id === phraseId)?.text ?? '';
        notify('success', 'Снимката е зачувана', `Додаден е нов примерок за „${phraseText}“.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Грешка при снимање.';
      notify('error', 'Неуспешно снимање', msg);
    } finally {
      setIsSavingSample(false);
    }
  };

  return (
    <div className="space-y-8 pb-12 animate-page-enter">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="space-y-2">
          <h1
            className="font-display text-3xl font-extrabold sm:text-4xl"
            style={{ color: 'var(--text-primary)' }}
          >
            Мој говорен профил
          </h1>
          <p className="max-w-2xl text-base" style={{ color: 'var(--text-secondary)' }}>
            Прегледај ги зачуваните фрази, преслушај ги снимките, додај нови зборови или сними
            повторно постоечки зборови. Новите снимки се испраќаат до VEZILKA LiteLLM.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('training')}
          className="glas-btn-primary inline-flex min-h-[48px] shrink-0 items-center gap-2 self-start rounded-full px-6 text-sm font-bold lg:self-auto"
        >
          <span>Отвори Обука на говор</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Top Grid: Profile Name + Add Phrase + Quick Accessibility */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSaveName} className="glas-card space-y-4 p-6 lg:col-span-4">
          <div className="flex items-center gap-3">
            <User className="h-6 w-6" style={{ color: 'var(--brand-red)' }} />
            <h2 className="font-display text-lg font-extrabold" style={{ color: 'var(--text-primary)' }}>
              Податоци за профилот
            </h2>
          </div>

          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Внеси име на профил"
            className="min-h-[48px] w-full rounded-xl border px-3.5 text-base font-medium"
            style={{
              backgroundColor: 'var(--bg-page)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          />

          <button
            type="submit"
            className="glas-btn-primary min-h-[46px] w-full rounded-xl text-sm font-bold"
          >
            {profile ? 'Зачувај промена на име' : 'Креирај профил'}
          </button>
        </form>

        <form onSubmit={handleCreatePhrase} className="glas-card space-y-4 p-6 lg:col-span-4">
          <div className="flex items-center gap-3">
            <Plus className="h-6 w-6" style={{ color: 'var(--brand-red)' }} />
            <h2 className="font-display text-lg font-extrabold" style={{ color: 'var(--text-primary)' }}>
              Додај нов збор или фраза
            </h2>
          </div>

          <input
            type="text"
            value={newPhraseText}
            onChange={(e) => setNewPhraseText(e.target.value)}
            placeholder="На пр. Сакам да седам"
            className="min-h-[48px] w-full rounded-xl border px-3.5 text-base font-medium"
            style={{
              backgroundColor: 'var(--bg-page)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          />

          <button
            type="submit"
            className="min-h-[46px] w-full rounded-xl border text-sm font-bold transition-colors hover:bg-black/[0.03]"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            Додај во мојата листа
          </button>
        </form>

        {/* Quick accessibility toggles required on Profile/Settings */}
        <div className="glas-card space-y-4 p-6 lg:col-span-4">
          <div className="flex items-center gap-3">
            <Eye className="h-6 w-6" style={{ color: 'var(--brand-red)' }} />
            <h2 className="font-display text-lg font-extrabold" style={{ color: 'var(--text-primary)' }}>
              Брза пристапност
            </h2>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                <Type className="h-4 w-4" />
                Големина на букви
              </span>
              <div className="flex gap-1">
                {(['normal', 'large', 'xlarge'] as TextSizeScale[]).map((size, idx) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => updateSettings({ textSize: size })}
                    className="min-h-[38px] rounded-lg border px-2.5 text-xs font-bold"
                    style={{
                      backgroundColor:
                        settings.textSize === size ? 'var(--brand-red)' : 'var(--bg-page)',
                      borderColor:
                        settings.textSize === size ? 'var(--brand-red)' : 'var(--border-subtle)',
                      color: settings.textSize === size ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    {idx === 0 ? 'А' : idx === 1 ? 'А+' : 'А++'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Висок контраст
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.highContrast}
                onClick={() => updateSettings({ highContrast: !settings.highContrast })}
                className="min-h-[38px] rounded-full px-4 text-xs font-bold text-white"
                style={{
                  backgroundColor: settings.highContrast ? 'var(--brand-red)' : '#71717A',
                }}
              >
                {settings.highContrast ? 'Вклучен' : 'Исклучен'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {micError && (
        <div
          className="flex items-start gap-3 rounded-2xl border-2 p-4"
          style={{
            backgroundColor: 'var(--bg-accent-soft)',
            borderColor: 'var(--brand-red)',
          }}
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--brand-red)' }} />
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            {micError}
          </p>
        </div>
      )}

      {/* Saved Phrases & Recordings List */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
          Зачувани фрази и снимки ({phrases.length})
        </h2>

        <div className="grid gap-5 md:grid-cols-2">
          {phrases.map((phrase) => {
            const phraseSamples = samples.filter((s) => s.phraseId === phrase.id);
            const isRecordingThis = recordingPhraseId === phrase.id;

            return (
              <div key={phrase.id} className="glas-card flex flex-col justify-between space-y-4 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
                        {phrase.text}
                      </h3>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                        style={{
                          backgroundColor:
                            phraseSamples.length >= MIN_SAMPLES_PER_PHRASE
                              ? '#DCFCE7'
                              : 'var(--bg-accent-soft)',
                          color:
                            phraseSamples.length >= MIN_SAMPLES_PER_PHRASE
                              ? '#166534'
                              : 'var(--brand-red)',
                        }}
                      >
                        {phraseSamples.length} / {MIN_SAMPLES_PER_PHRASE} снимки
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {phrase.isDefault ? 'Основна фраза' : 'Корисничка фраза'}
                    </p>
                  </div>

                  {!phrase.isDefault && (
                    <button
                      type="button"
                      onClick={() => removePhrase(phrase.id)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border text-red-600 hover:bg-red-50"
                      style={{ borderColor: 'var(--border-subtle)' }}
                      aria-label={`Отстрани фраза ${phrase.text}`}
                      title="Отстрани фраза"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {isRecordingThis && (
                  <WaveformVisualizer
                    levels={levels}
                    isRecording={true}
                    label={`Се снима нов примерок за „${phrase.text}“...`}
                  />
                )}

                <div className="space-y-2">
                  {phraseSamples.length === 0 ? (
                    <p
                      className="rounded-xl border border-dashed px-3.5 py-3 text-xs"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      Нема зачувани снимки за оваа фраза.
                    </p>
                  ) : (
                    phraseSamples.map((sample, idx) => (
                      <AudioPlayerRow
                        key={sample.id}
                        sample={sample}
                        index={idx}
                        onDelete={deleteSample}
                      />
                    ))
                  )}
                </div>

                <div className="pt-1">
                  {isRecordingThis ? (
                    <button
                      type="button"
                      onClick={() => void stopReRecord()}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-bold text-white"
                    >
                      <Square className="h-4 w-4 fill-current text-red-500" />
                      <span>Запри и зачувај</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(recordingPhraseId) || isSavingSample}
                      onClick={() => void startReRecord(phrase.id)}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-bold transition-colors hover:bg-black/[0.03] disabled:opacity-50"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Mic className="h-4 w-4" style={{ color: 'var(--brand-red)' }} />
                      <span>
                        {phraseSamples.length > 0
                          ? 'Сними повторно / Додај примерок'
                          : 'Сними прв примерок'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
