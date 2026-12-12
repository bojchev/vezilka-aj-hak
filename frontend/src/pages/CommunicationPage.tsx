import {
  AlertCircle,
  CheckCircle2,
  Eraser,
  Expand,
  Info,
  Mic,
  Pause,
  Play,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { WaveformVisualizer } from '../components/WaveformVisualizer';
import { useApp } from '../context/AppContext';
import {
  hasSpeech,
  registeredPhrases,
  extractAcousticFingerprint,
  matchAgainstPersonalizedProfile,
} from '../services/acousticMatcher';
import {
  MicrophoneError,
  startMicrophoneRecording,
  type ActiveRecordingSession,
} from '../services/audioRecorder';
import { recognizeWithBackendMoonshine } from '../services/backendClient';
import {
  pendingSpeechLabel,
  pauseSpeech,
  resumeSpeech,
  speakText,
  stopSpeech,
  type TtsPlaybackState,
} from '../services/tts';

const IDLE_BARS = new Array<number>(28).fill(0.14);

export function CommunicationPage() {
  const {
    profile,
    phrases,
    samples,
    settings,
    notify,
    navigate,
  } = useApp();

  const [isRecording, setIsRecording] = useState(false);
  const [isRequestingMic, setIsRequestingMic] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [levels, setLevels] = useState<number[]>(IDLE_BARS);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');
  const [result, setResult] = useState<'matched' | 'retry' | null>(null);
  const vocabulary = registeredPhrases(phrases, samples);
  const canRecord = vocabulary.length > 0 && !isProcessing && !isRequestingMic;
  const [ttsState, setTtsState] = useState<TtsPlaybackState>('idle');
  const pendingSpeech = pendingSpeechLabel(ttsState);
  const [showLargeCard, setShowLargeCard] = useState(false);

  const sessionRef = useRef<ActiveRecordingSession | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      sessionRef.current?.cancel();
      if (timerRef.current) window.clearInterval(timerRef.current);
      stopSpeech(setTtsState);
    };
  }, []);

  const handleStartRecording = async () => {
    if (isRecording || !canRecord) return;
    stopSpeech(setTtsState);
    setResult(null);
    setMicError(null);
    setIsRequestingMic(true);

    try {
      const session = await startMicrophoneRecording((bars) => {
        setLevels(bars);
      }, 28);
      sessionRef.current = session;
      setMessageText('');
      setIsRecording(true);
      setElapsedMs(0);
      const started = Date.now();
      timerRef.current = window.setInterval(() => {
        setElapsedMs(Date.now() - started);
      }, 100);
    } catch (err) {
      const msg =
        err instanceof MicrophoneError
          ? err.message
          : 'Не можеше да се стартува микрофонот. Проверете ги дозволите.';
      setMicError(msg);
      notify('error', 'Грешка со микрофонот', msg);
    } finally {
      setIsRequestingMic(false);
    }
  };

  const handleStopRecording = async () => {
    const session = sessionRef.current;
    if (!session) return;

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    setIsRecording(false);
    setLevels(IDLE_BARS);
    setIsProcessing(true);

    try {
      const recorded = await session.stop();
      const fingerprint = await extractAcousticFingerprint(recorded.blob);
      if (!hasSpeech(fingerprint)) {
        setResult('retry');
        return;
      }
      const recognition = await recognizeWithBackendMoonshine(recorded.blob);
      const match = matchAgainstPersonalizedProfile(fingerprint, phrases, samples, recognition);
      setMessageText(match?.text ?? '');
      setResult(match ? 'matched' : 'retry');
    } catch (err) {
      setMessageText('');
      setResult(null);
      notify('error', 'Препознавањето не успеа', err instanceof Error ? err.message : 'Обиди се повторно.');
    } finally {
      sessionRef.current = null;
      setIsProcessing(false);
    }
  };

  const editMessage = (text: string) => {
    if (ttsState !== 'idle') stopSpeech(setTtsState);
    setResult(null);
    setMessageText(text);
  };

  const handleReadAloud = () => {
    speakText(
      messageText,
      {
        rate: settings.speechRate,
      },
      {
        onStateChange: setTtsState,
        onError: (msg) => notify('warning', 'Читање на глас', msg),
      }
    );
  };

  return (
    <div className="space-y-8 pb-12 animate-page-enter">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="space-y-2">
          <h1
            className="font-display text-3xl font-extrabold sm:text-4xl"
            style={{ color: 'var(--text-primary)' }}
          >
            Комуникација во реално време
          </h1>
          <p className="max-w-2xl text-base" style={{ color: 'var(--text-secondary)' }}>
            Изговори збор или фраза од твоите снимки. Провери ја пораката и притисни „Прочитај на глас“.
          </p>
        </div>
      </section>

      {/* No training samples guidance */}
      {vocabulary.length === 0 && (
        <div
          className="flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--brand-red)' }} />
            <div>
              <p className="font-bold" style={{ color: 'var(--text-primary)' }}>
                {profile
                  ? `Профилот „${profile.name}“ нема употребливи снимки`
                  : 'Нема снимки за препознавање'}
              </p>
              <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
                Сними барем еден збор во „Обука на говор“ за да може Глас да го препознае твојот изговор.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('training')}
            className="glas-btn-primary min-h-[46px] shrink-0 rounded-full px-5 text-sm font-bold"
          >
            Оди на Обука
          </button>
        </div>
      )}

      {/* Microphone Error Banner */}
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
              Нема пристап до микрофон
            </p>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-primary)' }}>
              {micError}
            </p>
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Speech Recording & Personalized Recognition */}
        <section className="glas-card flex flex-col justify-between space-y-6 p-6 sm:p-7 lg:col-span-5">
          <div className="space-y-4 text-center">
            <div className="flex items-center justify-between text-left">
              <h2 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
                Снимање говор
              </h2>
              <span
                className="rounded-full px-3 py-1 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--bg-surface-muted)',
                  color: 'var(--text-secondary)',
                }}
              >
                LiteLLM + профил
              </span>
            </div>

            <h3
              className="rounded-2xl px-4 py-3 text-base font-bold leading-snug"
              style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--text-primary)' }}
            >
              Глас препознава само зборови и фрази за кои имаш снимки во профилот.
            </h3>

            {/* Central Big Microphone Button */}
            <div className="flex flex-col items-center justify-center py-4">
              <div className="relative flex items-center justify-center">
                {isRecording && (
                  <span
                    className="animate-pulse-halo absolute inset-0 rounded-full"
                    style={{ backgroundColor: 'var(--brand-red)' }}
                  />
                )}
                <button
                  type="button"
                  disabled={!canRecord}
                  onClick={() =>
                    isRecording ? void handleStopRecording() : void handleStartRecording()
                  }
                  aria-label={isRecording ? 'Прекини снимање говор' : 'Започни снимање говор'}
                  className="relative flex h-36 w-36 flex-col items-center justify-center gap-2 rounded-full text-white shadow-xl transition-transform active:scale-95 disabled:opacity-60 sm:h-40 sm:w-40"
                  style={{
                    backgroundColor: isRecording ? '#18181B' : 'var(--brand-red)',
                    boxShadow: 'var(--shadow-elevated)',
                  }}
                >
                  {isRecording ? (
                    <>
                      <Square className="h-10 w-10 fill-current text-red-500" />
                      <span className="text-sm font-extrabold">Запри</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-11 w-11" />
                      <span className="text-sm font-extrabold">
                        {isRequestingMic
                          ? 'Дозвола...'
                          : isProcessing
                            ? 'Анализа...'
                            : 'Зборувај'}
                      </span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                disabled={!canRecord}
                onClick={() =>
                  isRecording ? void handleStopRecording() : void handleStartRecording()
                }
                className="mt-5 min-h-[48px] rounded-full border px-6 py-2.5 text-sm font-bold transition-colors"
                style={{
                  backgroundColor: isRecording ? 'var(--bg-accent-soft)' : 'var(--bg-surface)',
                  borderColor: isRecording ? 'var(--brand-red)' : 'var(--border-strong)',
                  color: isRecording ? 'var(--brand-red)' : 'var(--text-primary)',
                }}
              >
                {isRecording ? 'Прекини снимање' : 'Започни снимање'}
              </button>
            </div>

            <WaveformVisualizer
              levels={levels}
              isRecording={isRecording}
              label={
                isRecording
                  ? `Снимање во тек (${(elapsedMs / 1000).toFixed(1)} сек)...`
                  : isProcessing
                    ? 'Се споредува со твоите снимени примери...'
                    : vocabulary.length === 0
                      ? 'Прво сними збор во „Обука на говор“.'
                      : 'Притисни на микрофонот и изговори снимена фраза'
              }
            />
          </div>

          {result && (
            <p
              role="status"
              className="flex items-center justify-center gap-2 rounded-2xl p-4 text-center text-lg font-bold"
              style={{
                backgroundColor: result === 'retry' ? 'var(--bg-accent-soft)' : 'var(--bg-surface-muted)',
                color: 'var(--text-primary)',
              }}
            >
              {result === 'retry' ? (
                'Не препознав збор или фраза. Те молам, повтори.'
              ) : (
                <>
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  {messageText}
                </>
              )}
            </p>
          )}
        </section>

        {/* Right: Recognized Text Editor & Text-to-Speech Output */}
        <section className="glas-card flex flex-col justify-between space-y-6 p-6 sm:p-7 lg:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
                Порака за комуникација
              </h2>

              <div className="flex items-center gap-2">
                {messageText.trim() && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowLargeCard(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Expand className="h-3.5 w-3.5" />
                      <span>Голем приказ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => editMessage('')}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      <span>Исчисти</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <label className="block space-y-2">
              <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                Препознаениот текст може рачно да се дополни или коригира:
              </span>
              <textarea
                rows={4}
                value={messageText}
                disabled={isRecording || isProcessing}
                onChange={(e) => editMessage(e.target.value)}
                placeholder="Тука ќе се појави препознаената фраза или напишете порака рачно..."
                className="w-full rounded-2xl border p-4 text-xl font-bold leading-relaxed sm:text-2xl"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>

            {/* Quick phrase chips */}
            {vocabulary.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                  Брз избор од твоите фрази:
                </p>
                <div className="flex flex-wrap gap-2">
                  {vocabulary.map((phrase) => (
                    <button
                      key={phrase.id}
                      type="button"
                      disabled={isRecording || isProcessing}
                      onClick={() => editMessage(phrase.text)}
                      className="min-h-[44px] rounded-full border px-4 py-2 text-sm font-bold transition-colors hover:bg-black/[0.03]"
                      style={{
                        backgroundColor:
                          messageText === phrase.text
                            ? 'var(--bg-accent-soft)'
                            : 'var(--bg-surface)',
                        borderColor:
                          messageText === phrase.text ? 'var(--brand-red)' : 'var(--border-subtle)',
                        color:
                          messageText === phrase.text ? 'var(--brand-red)' : 'var(--text-primary)',
                      }}
                    >
                      {phrase.text}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* TTS Section */}
          <div className="space-y-4 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleReadAloud}
                disabled={!messageText.trim() || !!pendingSpeech}
                className="glas-btn-primary inline-flex min-h-[60px] flex-1 items-center justify-center gap-3 rounded-2xl px-7 py-4 text-lg font-extrabold shadow-md disabled:opacity-45"
              >
                <Volume2 className="h-6 w-6" />
                <span aria-live="polite">{pendingSpeech ?? 'Прочитај на глас'}</span>
              </button>

              {ttsState === 'speaking' && (
                <button
                  type="button"
                  onClick={() => pauseSpeech(setTtsState)}
                  className="inline-flex min-h-[60px] items-center gap-2 rounded-2xl border px-5 py-4 text-base font-bold"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Pause className="h-5 w-5" />
                  <span>Пауза</span>
                </button>
              )}

              {ttsState === 'paused' && (
                <button
                  type="button"
                  onClick={() => resumeSpeech(setTtsState)}
                  className="inline-flex min-h-[60px] items-center gap-2 rounded-2xl border px-5 py-4 text-base font-bold"
                  style={{
                    backgroundColor: 'var(--bg-accent-soft)',
                    borderColor: 'var(--brand-red)',
                    color: 'var(--brand-red)',
                  }}
                >
                  <Play className="h-5 w-5" />
                  <span>Продолжи</span>
                </button>
              )}

              {ttsState !== 'idle' && (
                <button
                  type="button"
                  onClick={() => stopSpeech(setTtsState)}
                  className="inline-flex min-h-[60px] items-center gap-2 rounded-2xl border px-5 py-4 text-base font-bold"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--brand-red)',
                  }}
                >
                  <Square className="h-5 w-5 fill-current" />
                  <span>Запри</span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Large screen display card modal for showing to listener */}
      {showLargeCard && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-between bg-zinc-950 p-6 text-white sm:p-10"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowLargeCard(false)}
              className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl border border-white/30 bg-white/10 px-5 text-base font-bold text-white"
            >
              <X className="h-5 w-5" />
              <span>Затвори</span>
            </button>
          </div>
          <div className="my-auto text-center">
            <p className="font-display text-5xl font-extrabold leading-tight sm:text-7xl">
              {messageText}
            </p>
          </div>
          <div className="flex justify-center">
            <button
              type="button"
              onClick={pendingSpeech ? () => stopSpeech(setTtsState) : handleReadAloud}
              className="inline-flex min-h-[60px] items-center gap-3 rounded-full bg-red-600 px-8 text-lg font-extrabold text-white"
            >
              <Volume2 className="h-6 w-6" />
              <span aria-live="polite">{pendingSpeech ? pendingSpeech + ' · Запри' : 'Прочитај на глас'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
