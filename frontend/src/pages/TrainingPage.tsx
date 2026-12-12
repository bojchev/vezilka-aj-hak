import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Info,
  Mic,
  Plus,
  Square,
  UserCheck,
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

const IDLE_BARS = new Array<number>(28).fill(0.14);

export function TrainingPage() {
  const {
    profile,
    saveUserProfile,
    phrases,
    addPhrase,
    samples,
    addSample,
    deleteSample,
    trainingStats,
    notify,
    navigate,
  } = useApp();

  const [profileInput, setProfileInput] = useState(profile?.name ?? '');
  const [newPhraseInput, setNewPhraseInput] = useState('');
  const [selectedPhraseId, setSelectedPhraseId] = useState<string>(
    phrases[1]?.id ?? phrases[0]?.id ?? ''
  );
  const [recordingPhraseId, setRecordingPhraseId] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>(IDLE_BARS);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isRequestingMic, setIsRequestingMic] = useState(false);
  const [isSavingSample, setIsSavingSample] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const sessionRef = useRef<ActiveRecordingSession | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (profile && !profileInput) {
      setProfileInput(profile.name);
    }
  }, [profile, profileInput]);

  useEffect(() => {
    return () => {
      sessionRef.current?.cancel();
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const selectedPhrase = phrases.find((p) => p.id === selectedPhraseId) ?? phrases[0];

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    saveUserProfile(profileInput);
  };

  const handleAddPhrase = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addPhrase(newPhraseInput);
    if (res.ok) {
      setNewPhraseInput('');
    } else if (res.error) {
      notify('warning', 'Проверка на фраза', res.error);
    }
  };

  const startRecording = async (phraseId: string) => {
    if (recordingPhraseId || isSavingSample || isRequestingMic) return;
    setMicError(null);
    setIsRequestingMic(true);

    try {
      const session = await startMicrophoneRecording((bars) => {
        setLevels(bars);
      }, 28);

      sessionRef.current = session;
      setRecordingPhraseId(phraseId);
      setElapsedMs(0);
      const started = Date.now();
      timerRef.current = window.setInterval(() => {
        setElapsedMs(Date.now() - started);
      }, 100);
    } catch (err) {
      const msg =
        err instanceof MicrophoneError
          ? err.message
          : 'Не можеше да се вклучи микрофонот. Проверете ги дозволите.';
      setMicError(msg);
      notify('error', 'Проблем со микрофонот', msg);
    } finally {
      setIsRequestingMic(false);
    }
  };

  const stopRecording = async () => {
    const session = sessionRef.current;
    const phraseId = recordingPhraseId;
    if (!session || !phraseId) return;

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    setRecordingPhraseId(null);
    setLevels(IDLE_BARS);
    setIsSavingSample(true);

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
      const msg = err instanceof Error ? err.message : 'Грешка при зачувување на снимката.';
      notify('error', 'Снимањето не успеа', msg);
    } finally {
      setIsSavingSample(false);
    }
  };

  const activePhraseSamples = selectedPhrase
    ? samples.filter((s) => s.phraseId === selectedPhrase.id)
    : [];

  return (
    <div className="space-y-8 pb-12 animate-page-enter">
      {/* Header & Progress */}
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="space-y-2">
          <h1
            className="font-display text-3xl font-extrabold sm:text-4xl"
            style={{ color: 'var(--text-primary)' }}
          >
            Персонализирана обука на говорот
          </h1>
          <p className="max-w-2xl text-base" style={{ color: 'var(--text-secondary)' }}>
            Креирај говорен профил и сними најмалку 3 примери за секоја важна фраза за системот да
            го научи твојот индивидуален изговор.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('communicate')}
          className="glas-btn-primary inline-flex min-h-[50px] shrink-0 items-center gap-2 self-start rounded-full px-6 py-3 text-sm font-bold shadow-sm lg:self-auto"
        >
          <span>Премини на Комуникација</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      {/* Honest scope clarification */}
      <div
        className="flex items-start gap-3 rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <Info className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--brand-red)' }} />
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Новите снимки за обука се испраќаат до VEZILKA LiteLLM за препознавање.
          Сними ја секоја фраза трипати за подобро совпаѓање.
        </p>
      </div>

      {/* Step 1: Profile + Progress */}
      <section className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSaveProfile} className="glas-card space-y-4 p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
              1. Говорен профил
            </h2>
            {profile && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                <UserCheck className="h-3.5 w-3.5" />
                Активен: {profile.name}
              </span>
            )}
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Име на корисникот или профилот
            </span>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={profileInput}
                onChange={(e) => setProfileInput(e.target.value)}
                placeholder="На пр. Марко или Мојот профил"
                className="min-h-[50px] flex-1 rounded-2xl border px-4 text-base font-medium"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="submit"
                className="glas-btn-primary min-h-[50px] rounded-2xl px-6 text-sm font-bold"
              >
                {profile ? 'Ажурирај профил' : 'Креирај профил'}
              </button>
            </div>
          </label>
        </form>

        <div className="glas-card flex flex-col justify-between space-y-4 p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
                Прогрес на обуката
              </h2>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Завршени фрази (3+ примери): {trainingStats.completedPhrases} од{' '}
                {trainingStats.totalPhrases}
              </p>
            </div>
            <span
              className="font-display text-3xl font-extrabold"
              style={{ color: 'var(--brand-red)' }}
            >
              {trainingStats.percentComplete}%
            </span>
          </div>

          <div
            className="h-4 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--bg-surface-muted)' }}
            role="progressbar"
            aria-valuenow={trainingStats.percentComplete}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${trainingStats.percentComplete}%`,
                backgroundColor: 'var(--brand-red)',
              }}
            />
          </div>

          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Вкупно зачувани аудио примери во локалната меморија: {trainingStats.totalSamples}
          </p>
        </div>
      </section>

      {/* Microphone permission error banner */}
      {micError && (
        <div
          className="flex items-start gap-3 rounded-2xl border-2 p-4"
          style={{
            backgroundColor: 'var(--bg-accent-soft)',
            borderColor: 'var(--brand-red)',
          }}
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" style={{ color: 'var(--brand-red)' }} />
          <div>
            <p className="font-bold" style={{ color: 'var(--brand-red)' }}>
              Дозволата за микрофон е потребна за снимање
            </p>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-primary)' }}>
              {micError}
            </p>
          </div>
        </div>
      )}

      {/* Step 2: Phrase list & Active Recorder */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Phrase list */}
        <div className="glas-card space-y-4 p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
              2. Зборови и фрази
            </h2>
            <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Мин. {MIN_SAMPLES_PER_PHRASE} примери
            </span>
          </div>

          <div className="space-y-2.5">
            {phrases.map((phrase) => {
              const count = samples.filter((s) => s.phraseId === phrase.id).length;
              const complete = count >= MIN_SAMPLES_PER_PHRASE;
              const isSelected = selectedPhrase?.id === phrase.id;

              return (
                <button
                  key={phrase.id}
                  type="button"
                  onClick={() => setSelectedPhraseId(phrase.id)}
                  className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--bg-accent-soft)'
                      : 'var(--bg-surface-muted)',
                    borderColor: isSelected ? 'var(--brand-red)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-3">
                    {complete ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                    ) : (
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold"
                        style={{
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {count}
                      </span>
                    )}
                    <span className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                      {phrase.text}
                    </span>
                  </div>

                  <span
                    className="rounded-full px-3 py-1 text-xs font-bold"
                    style={{
                      backgroundColor: complete ? '#DCFCE7' : 'var(--bg-surface)',
                      color: complete ? '#166534' : 'var(--text-secondary)',
                    }}
                  >
                    {count} / {MIN_SAMPLES_PER_PHRASE}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Add new custom phrase */}
          <form onSubmit={handleAddPhrase} className="pt-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                Додај нова фраза за обука
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPhraseInput}
                  onChange={(e) => setNewPhraseInput(e.target.value)}
                  placeholder="На пр. Гладен сум"
                  className="min-h-[46px] flex-1 rounded-xl border px-3.5 text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--bg-page)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border px-4 text-sm font-bold transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Plus className="h-4 w-4" />
                  <span>Додај</span>
                </button>
              </div>
            </label>
          </form>
        </div>

        {/* Active phrase recorder panel */}
        <div className="glas-card flex flex-col justify-between space-y-6 p-5 sm:p-7 lg:col-span-7">
          {selectedPhrase ? (
            <>
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      Избрана фраза за снимање
                    </span>
                    <h3
                      className="font-display mt-1 text-3xl font-extrabold sm:text-4xl"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      „{selectedPhrase.text}“
                    </h3>
                  </div>

                  <div
                    className="rounded-2xl border px-4 py-2 text-center"
                    style={{
                      backgroundColor: 'var(--bg-page)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Примероци
                    </p>
                    <p
                      className="font-display text-2xl font-extrabold"
                      style={{
                        color:
                          activePhraseSamples.length >= MIN_SAMPLES_PER_PHRASE
                            ? '#10B981'
                            : 'var(--brand-red)',
                      }}
                    >
                      {activePhraseSamples.length} / {MIN_SAMPLES_PER_PHRASE}
                    </p>
                  </div>
                </div>

                <WaveformVisualizer
                  levels={levels}
                  isRecording={recordingPhraseId === selectedPhrase.id}
                  label={
                    recordingPhraseId === selectedPhrase.id
                      ? `Се снима... ${(elapsedMs / 1000).toFixed(1)} сек — Изговори „${selectedPhrase.text}“`
                      : isRequestingMic
                        ? 'Одобрете пристап до микрофонот во прелистувачот...'
                        : isSavingSample
                          ? 'Се анализира и зачувува снимката...'
                          : 'Притисни го копчето подолу и изговори ја фразата јасно во својот ритам'
                  }
                />

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {recordingPhraseId === selectedPhrase.id ? (
                    <button
                      type="button"
                      onClick={() => void stopRecording()}
                      className="inline-flex min-h-[60px] flex-1 items-center justify-center gap-3 rounded-2xl bg-zinc-900 px-6 py-4 text-lg font-bold text-white shadow-md transition-transform active:scale-98"
                    >
                      <Square className="h-5 w-5 fill-current text-red-500" />
                      <span>Запри и зачувај снимка</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(recordingPhraseId) || isSavingSample || isRequestingMic}
                      onClick={() => void startRecording(selectedPhrase.id)}
                      className="glas-btn-primary inline-flex min-h-[60px] flex-1 items-center justify-center gap-3 rounded-2xl px-6 py-4 text-lg font-bold shadow-md disabled:opacity-50"
                    >
                      <Mic className="h-6 w-6" />
                      <span>
                        {isRequestingMic
                          ? 'Се чека микрофон...'
                          : activePhraseSamples.length === 0
                            ? `Сними „${selectedPhrase.text}“`
                            : `Сними уште еден пример (${activePhraseSamples.length + 1})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Recorded samples list */}
              <div className="space-y-3 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
                <h4 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Зачувани снимки за „{selectedPhrase.text}“ ({activePhraseSamples.length})
                </h4>

                {activePhraseSamples.length === 0 ? (
                  <p
                    className="rounded-xl border border-dashed p-4 text-sm"
                    style={{
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Сè уште нема снимки за оваа фраза. Снимете најмалку {MIN_SAMPLES_PER_PHRASE}{' '}
                    примери за подобро персонализирано препознавање.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activePhraseSamples.map((sample, idx) => (
                      <AudioPlayerRow
                        key={sample.id}
                        sample={sample}
                        index={idx}
                        onDelete={deleteSample}
                      />
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}
