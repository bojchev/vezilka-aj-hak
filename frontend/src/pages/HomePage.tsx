import '@fontsource-variable/manrope'
import { useRef, useState } from 'react'
import {
  ArrowRight,
  AudioLines,
  Keyboard,
  Mic,
  Pause,
  Play,
  Volume2,
  Siren,
  ChevronDown,
  ShoppingBasket,
  House,
  Stethoscope,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import clips from '../constants/voice.json'
import conversation from './conversation.svg'
import './home.css'

const steps = [
  {
    icon: Mic,
    title: 'Сними фраза',
    detail:
      'Во „Обука на говор“ внеси име за профилот. Додај ја фразата „Сакам вода“ и сними ја трипати. Зборувај како што зборуваш секој ден.',
  },
  {
    icon: AudioLines,
    title: 'Кажи ја повторно',
    detail:
      'Отвори „Комуникација“, притисни „Започни снимање“ и кажи „Сакам вода“. Кога ќе запреш, Глас го споредува звукот со твоите снимки и ги проверува изговорените зборови.',
  },
  {
    icon: Volume2,
    title: 'Пушти ја пораката',
    detail:
      'Прочитај ја пораката на екранот. Ако пишува „Сакам вода“, притисни „Прочитај на глас“. Ако Глас згрешил, поправи го текстот или сними ја фразата повторно.',
  },
]

const examples = [
  { id: 'cold', context: 'Дома', icon: House },
  { id: 'bread', context: 'Во пекарница', icon: ShoppingBasket },
  { id: 'headache', context: 'Кај лекар', icon: Stethoscope },
] as const

const questions = [
  [
    'Зошто да снимам три примери?',
    'Истиот збор може да звучи различно кога зборуваш побрзо или потивко. Со повеќе примери, Глас полесно го препознава твојот изговор. По секој пример притисни „Запри и зачувај снимка“.',
  ],
  [
    'Може ли да кажам нова реченица?',
    'Глас препознава зборови и цели фрази што си ги снимил во профилот. Ако имаш одделни снимки за „Сакам“ и „Вода“, сними ја и целата фраза „Сакам вода“. За нова порака можеш и веднаш да го напишеш текстот.',
  ],
  [
    'Што ако Глас побара да повторам?',
    'Глас бара да повториш кога не слушнал доволно јасен говор или не нашол блиска фраза. Приближи го микрофонот, намали ја бучавата и обиди се повторно. Можеш и да ја избереш зачуваната фраза од екранот.',
  ],
  [
    'Дали ми треба интернет?',
    'За обука и препознавање ти треба интернет. Готовите итни пораки може да ги пуштиш и без интернет откако страницата ќе се вчита и зачува на уредот. За друг текст, Глас користи македонски глас на уредот ако е достапен, а во спротивно чита преку интернет.',
  ],
  [
    'Каде се чуваат моите снимки?',
    'Профилот и примерите се чуваат во овој прелистувач. Нема автоматски да се појават на друг уред. При обука и препознавање, Глас ја испраќа новата снимка до VEZILKA LiteLLM. Кога чита преку OmniVoice, таму го испраќа и текстот за читање.',
  ],
]

function useExamples() {
  const audio = useRef<HTMLAudioElement>(null)
  const [active, setActive] = useState<string>()
  const [failed, setFailed] = useState(false)

  function toggle(id: string) {
    const player = audio.current
    if (!player) return
    if (active === id && !player.paused) return player.pause()
    if (player.dataset.clip !== id) {
      player.dataset.clip = id
      player.src = '/audio/' + id + '.wav'
    }
    setFailed(false)
    player.play().catch(() => {
      if (player.dataset.clip === id) setFailed(true)
    })
  }

  return { audio, active, setActive, toggle, failed }
}

function VoiceExample({ playing, toggle }: { playing: boolean; toggle: () => void }) {
  return (
    <div className="conversation">
      <img src={conversation} alt="" width="620" height="480" />
      <button
        className="voice-example"
        onClick={toggle}
        aria-label={playing ? 'Пауза' : 'Слушни пример „Сакам вода“'}
      >
        <span className="voice-play">
          {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </span>
        <span>
          Сакам вода.
          <span className="voice-wave" aria-hidden="true">
            {[
              5, 10, 19, 11, 24, 30, 18, 8, 12, 6, 9, 18, 25, 12, 8, 16, 7, 4, 10, 22, 14, 29, 20,
              9, 17, 12, 6, 10, 5,
            ].map((height, i) => (
              <i
                key={i}
                style={{
                  height: height * 2.8 + '%',
                  animationDelay: -i * 0.08 + 's',
                  animationName: playing ? 'voice-sample' : 'none',
                }}
              />
            ))}
          </span>
        </span>
      </button>
    </div>
  )
}

export function HomePage() {
  const { navigate, trainingStats, profile } = useApp()
  const { audio, active, setActive, toggle, failed } = useExamples()
  const trained = trainingStats.totalSamples > 0
  return (
    <div className="landing">
      <audio
        ref={audio}
        onPlaying={(e) => setActive(e.currentTarget.dataset.clip)}
        onPause={() => setActive(undefined)}
        onEnded={() => setActive(undefined)}
      />
      {failed && (
        <p className="sample-error" role="alert">
          Звукот не се пушти. Обиди се повторно.
        </p>
      )}
      <section className="intro" aria-labelledby="intro-title">
        <div>
          <h1 id="intro-title">
            Твојот говор,
            <br />
            јасни зборови.
          </h1>
          <p>
            Глас им помага на луѓето со говорни тешкотии да комуницираат на македонски. Од твоите
            снимки учи како ги изговараш фразите, ги препознава и ги чита на глас.
          </p>
          <div className="intro-actions">
            <button
              className="glas-btn-primary"
              onClick={() => navigate(trained ? 'communicate' : 'training')}
            >
              {trained ? 'Започни разговор' : 'Започни со обука'} <ArrowRight size={20} />
            </button>
            <button onClick={() => navigate(trained ? 'training' : 'communicate')}>
              {trained ? <Mic size={20} /> : <Keyboard size={22} />}
              {trained ? 'Додај фраза' : 'Напиши порака'}
            </button>
          </div>
          {profile && (
            <p className="profile-note">
              {profile.name} · {trainingStats.totalSamples}{' '}
              {trainingStats.totalSamples === 1 ? 'снимка' : 'снимки'}
            </p>
          )}
        </div>
        <VoiceExample playing={active === 'water'} toggle={() => toggle('water')} />
      </section>
      <section id="how-it-works" aria-labelledby="how-title">
        <h2 id="how-title">Како работи Глас?</h2>
        <p className="walkthrough-lead">
          Да речеме дека сакаш да побараш чаша вода. Еве како од првата снимка стигнуваш до порака
          што другиот може да ја слушне.
        </p>
        <ol>
          {steps.map(({ icon: Icon, title, detail }) => (
            <li key={title}>
              <span className="step-icon">
                <Icon size={30} />
              </span>
              <h3>{title}</h3>
              <p>{detail}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="phrase-demo" aria-labelledby="examples-title">
        <div>
          <h2 id="examples-title">Како звучи Глас во секојдневен разговор?</h2>
          <p>
            Избери пример за да слушнеш како звучи пораката. За овие снимки не ти требаат профил или
            микрофон.
          </p>
        </div>
        <div className="example-list">
          {examples.map(({ id, context, icon: Icon }) => (
            <button key={id} onClick={() => toggle(id)} aria-pressed={active === id}>
              <Icon aria-hidden="true" />
              <span>
                <small>{context}</small>
                {clips[id]}
              </span>
              <span className="sample-play">{active === id ? <Pause /> : <Play />}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="type-message">
        <Keyboard size={42} aria-hidden="true" />
        <h2>Сакаш да кажеш нешто ново?</h2>
        <p>
          Можеш да напишеш порака на македонска кирилица и да ја пуштиш на глас. Ова е корисно кога
          немаш снимка за таа реченица или кога зборувањето те заморува.
        </p>
        <button className="glas-btn-primary" onClick={() => navigate('communicate')}>
          Отвори го полето за порака <ArrowRight size={20} />
        </button>
      </section>
      <section className="landing-faq" aria-labelledby="questions-title">
        <h2 id="questions-title">Чести прашања</h2>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>
                {question}
                <ChevronDown aria-hidden="true" />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <button className="urgent" onClick={() => navigate('emergency')}>
        <Siren />{' '}
        <span>
          Итна помош{' '}
          <small>
            Избери „Ми треба помош“ за да ја прикажеш пораката со големи букви и да ја пуштиш на
            глас. Глас не повикува служба.
          </small>
        </span>{' '}
        <ArrowRight />
      </button>
    </div>
  )
}
