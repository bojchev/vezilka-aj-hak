import {
  AlertTriangle,
  ArrowRight,
  AudioWaveform,
  Brain,
  CheckCircle2,
  MessageSquare,
  Mic,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export function HomePage() {
  const { navigate, trainingStats, profile } = useApp();

  const scrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-16 pb-12 animate-page-enter">
      {/* Hero section */}
      <section className="mx-auto max-w-3xl pt-4 text-center lg:pt-8">
        <div className="space-y-6">
          <div
            className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--bg-accent-soft)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--brand-red)',
            }}
          >
            <AudioWaveform className="h-4 w-4" />
            <span>Глас · Асистент за персонализирана комуникација</span>
          </div>

          <h1
            className="font-display text-4xl font-extrabold leading-[1.12] tracking-tight sm:text-5xl lg:text-[3.35rem]"
            style={{ color: 'var(--text-primary)' }}
          >
            Твојот глас. Твоите зборови. Твојата комуникација.
          </h1>

          <p
            className="mx-auto max-w-2xl text-lg leading-relaxed sm:text-xl"
            style={{ color: 'var(--text-secondary)' }}
          >
            Персонализирана AI технологија која го разбира твојот начин на зборување и ти помага да
            комуницираш полесно и послободно.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => navigate(trainingStats.totalSamples > 0 ? 'communicate' : 'training')}
              className="glas-btn-primary inline-flex min-h-[56px] items-center gap-2.5 rounded-full px-7 py-3.5 text-base font-bold shadow-md"
            >
              <span>Започни</span>
              <ArrowRight className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={scrollToHowItWorks}
              className="inline-flex min-h-[56px] items-center gap-2 rounded-full border px-7 py-3.5 text-base font-bold transition-colors hover:bg-black/[0.03]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <span>Како функционира?</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('emergency')}
              className="inline-flex min-h-[56px] items-center gap-2 rounded-full border px-6 py-3.5 text-base font-bold transition-colors"
              style={{
                backgroundColor: 'var(--bg-accent-soft)',
                borderColor: 'var(--brand-red)',
                color: 'var(--brand-red)',
              }}
            >
              <AlertTriangle className="h-5 w-5" />
              <span>Итна помош</span>
            </button>
          </div>

          {/* Honest status pill for returning users */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            {profile ? (
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Активен профил: <strong>{profile.name}</strong> ({trainingStats.totalSamples} снимки)
              </span>
            ) : (
              <span>Без сложено поставување — започни со креирање говорен профил за 1 минута.</span>
            )}
          </div>
        </div>
      </section>

      {/* Three core features */}
      <section className="space-y-6">
        <div className="max-w-2xl space-y-2">
          <h2
            className="font-display text-2xl font-extrabold sm:text-3xl"
            style={{ color: 'var(--text-primary)' }}
          >
            Дизајнирано за реална, самостојна комуникација
          </h2>
          <p className="text-base" style={{ color: 'var(--text-secondary)' }}>
            Секој човек има свој глас и ритам. Наместо корисникот да се приспособува на машината,
            системот учи од неговиот говор.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <article className="glas-card flex flex-col justify-between p-6">
            <div>
              <div
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--brand-red)' }}
              >
                <Brain className="h-6 w-6" />
              </div>
              <h3 className="font-display text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                1. Персонализирано препознавање говор
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Со снимање на неколку примери за важните зборови, Глас гради личен акустичен
                профил за лица со дизартрија или потешкотии по мозочен удар.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('training')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold"
              style={{ color: 'var(--brand-red)' }}
            >
              <span>Започни обука на говор</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </article>

          <article className="glas-card flex flex-col justify-between p-6">
            <div>
              <div
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--brand-red)' }}
              >
                <MessageSquare className="h-6 w-6" />
              </div>
              <h3 className="font-display text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                2. Комуникација во реално време
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Едноставен интерфејс со големо копче за микрофон, предлози при двоумење и лесно
                рачно доуредување на пораката.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('communicate')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold"
              style={{ color: 'var(--brand-red)' }}
            >
              <span>Отвори комуникација</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </article>

          <article className="glas-card flex flex-col justify-between p-6">
            <div>
              <div
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--brand-red)' }}
              >
                <Volume2 className="h-6 w-6" />
              </div>
              <h3 className="font-display text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                3. Претворање на текст во јасен говор
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Со еден допир на „Прочитај на глас“, пораката се изговара со јасен синтетички глас
                и целосна контрола (пауза, продолжување, запирање).
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('emergency')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold"
              style={{ color: 'var(--brand-red)' }}
            >
              <span>Види итна комуникација</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </article>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="glas-card p-6 sm:p-8 lg:p-10">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2
              className="font-display text-2xl font-extrabold sm:text-3xl"
              style={{ color: 'var(--text-primary)' }}
            >
              Како функционира процесот?
            </h2>
            <p className="mt-1.5 text-base" style={{ color: 'var(--text-secondary)' }}>
              Снимање на глас → препознавање на зборови → разбирлива комуникација
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('training')}
            className="glas-btn-primary inline-flex min-h-[48px] items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold"
          >
            <span>Испробај со твојот глас</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid items-stretch gap-4 md:grid-cols-3">
          {[
            {
              step: 'Чекор 1',
              icon: Mic,
              title: 'Снимање на глас',
              desc: 'Корисникот избира важна фраза (на пр. „Вода“, „Помош“, „Болка“) и снима најмалку 3 примери на својот изговор.',
            },
            {
              step: 'Чекор 2',
              icon: AudioWaveform,
              title: 'Препознавање на зборови',
              desc: 'При секој следен разговор, системот го анализира гласот и го споредува со персонализираниот говорен профил.',
            },
            {
              step: 'Чекор 3',
              icon: Volume2,
              title: 'Разбирлива комуникација',
              desc: 'Точниот збор се прикажува со читливи букви и може веднаш да се прочита на глас за околината.',
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative flex flex-col rounded-2xl border p-6"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="mb-4 flex items-center justify-between">
                  <span
                    className="rounded-full px-3 py-1 text-xs font-bold"
                    style={{
                      backgroundColor: 'var(--bg-accent-soft)',
                      color: 'var(--brand-red)',
                    }}
                  >
                    {item.step}
                  </span>
                  <Icon className="h-6 w-6" style={{ color: 'var(--brand-red)' }} />
                </div>
                <h3 className="font-display text-lg font-extrabold" style={{ color: 'var(--text-primary)' }}>
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {item.desc}
                </p>
                {idx < 2 && (
                  <ArrowRight
                    className="mt-4 hidden h-5 w-5 self-end md:block"
                    style={{ color: 'var(--text-muted)' }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
