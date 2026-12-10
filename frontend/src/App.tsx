import {
  ArrowRight,
  AudioLines,
  BarChart3,
  BookOpen,
  CircleHelp,
  Globe2,
  GraduationCap,
  Headphones,
  Layers,
  Mic,
  Sparkles,
  Waves,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Learn } from './Learn'
import { ProgressPage } from './Progress'
import { Voice } from './Voice'
import { api, keep, read } from './api'
import type { Stage, Topic } from './types'

const routes = [
  ['/', 'Home'],
  ['/learn', 'Learn'],
  ['/progress', 'Progress'],
  ['/voice', 'Voice Setup'],
] as const

const showcaseExamples = [
  {
    id: 'ta-partial',
    label: 'Tamil–English · Initial intuition',
    langTag: 'Mixed தமிழ் + EN',
    transcript: 'Wall நம்மள opposite directionல push பண்ணும்.',
    conceptScore: 25,
    englishScore: null as number | null,
    feedback: 'Physics direction understood (25/100). Prompts student on equal magnitude — English stays unassessed while learning in Tamil.',
  },
  {
    id: 'hi-improved',
    label: 'Hindi–English · Core law',
    langTag: 'Mixed Hinglish',
    transcript: 'Dono forces barabar hain aur opposite direction mein hain.',
    conceptScore: 50,
    englishScore: null as number | null,
    feedback: 'Core equal-and-opposite idea recognised (50/100). Unlocks the academic English model sentence for practice.',
  },
  {
    id: 'en-complete',
    label: 'English · Full explanation',
    langTag: 'Academic English',
    transcript: 'When I push on a wall, the wall pushes back with an equal force in the opposite direction. The forces act on different objects.',
    conceptScore: 100,
    englishScore: 100,
    feedback: 'Complete physics mastery (100/100) and independent academic English expression score (100/100) saved to Progress.',
  },
] as const

function Home({ topics, startTopic }: { topics: Topic[]; startTopic: (topicId: string) => void }) {
  const [previewIdx, setPreviewIdx] = useState(0)
  const preview = showcaseExamples[previewIdx]

  const steps = [
    {
      icon: Mic,
      title: 'Speak naturally',
      copy: 'Use Wispr Flow to dictate in the language you think in. Review what it transcribed before sending.',
    },
    {
      icon: BookOpen,
      title: 'Understand the concept',
      copy: 'Read or hear a short lesson and try explaining the physics in your own words.',
    },
    {
      icon: BarChart3,
      title: 'Practise and track',
      copy: 'Try an English explanation and see your two skill scores separately.',
    },
  ]

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <div className="badge">
              <span /> Local Learning Mode — No API key required
            </div>
            <h1>
              Learn in your
              <br /> <em>own words.</em>
            </h1>
            <p className="pitch">
              Understand physics in the language you think in. Build the confidence to explain it in English.
            </p>
            <div className="actions hero-actions">
              <a className="button primary" href="#/learn">
                <Mic size={18} /> Start Learning
              </a>
              <a className="button secondary" href="#/voice">
                <Headphones size={18} /> Voice Setup
              </a>
            </div>
            <div className="language-list">
              <Globe2 size={16} /> English <b /> <span lang="ta">தமிழ்</span> <b /> <span lang="hi">हिन्दी</span> <b /> Mixed-language input
            </div>
            <div className="hero-stats" aria-label="Platform highlights">
              <div className="hero-stat">
                <strong>{topics.length || 9} Topics</strong>
                <span>Class 11 Laws of Motion</span>
              </div>
              <div className="hero-stat">
                <strong>3 Languages</strong>
                <span>English, Tamil &amp; Hindi</span>
              </div>
              <div className="hero-stat">
                <strong>2 Scores</strong>
                <span>Concept vs. English</span>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-float-top">
              <Sparkles size={14} /> Voice-first · Rubric grounded
            </div>
            <div className="hero-frame">
              <img src="/learning.webp" alt="A student writes notes at her desk in a sunlit study." />
            </div>
            <div className="hero-note">
              <span className="feature">
                <AudioLines size={22} />
              </span>
              <div>
                <strong>Example transcript</strong>
                <span lang="ta">“Newton’s third law தமிழ்ல explain பண்ணுங்க.”</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="wrap section-block">
        <div className="section-title">
          <span className="eyebrow">HOW IT WORKS</span>
          <h2>From speaking to understanding.</h2>
          <p>Three guided steps designed for bilingual students transitioning from regional thinking to scientific English.</p>
        </div>
        <div className="cards-three">
          {steps.map(({ icon: Icon, title, copy }, index) => (
            <article className="card feature-card" key={title}>
              <span className="step-num">0{index + 1}</span>
              <div className={'feature hue-' + index}>
                <Icon size={23} />
              </div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="wrap section-block" style={{ paddingTop: 10 }}>
        <div className="section-title">
          <span className="eyebrow">DUAL-AXIS EVALUATION</span>
          <h2>Science knowledge, never hidden behind English.</h2>
          <p>Click an example below to see how LangBridge scores physics understanding independently from English fluency.</p>
        </div>
        <div className="showcase-card">
          <div className="showcase-tabs" role="group" aria-label="Scoring examples">
            {showcaseExamples.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className="showcase-tab"
                aria-pressed={previewIdx === idx}
                onClick={() => setPreviewIdx(idx)}
              >
                <div className="showcase-tab-head">
                  <strong>{item.label}</strong>
                  <span className="pill-tag">{item.langTag}</span>
                </div>
                <p>{item.transcript}</p>
              </button>
            ))}
          </div>
          <div className="showcase-result">
            <div className="showcase-quote">
              <small>Confirmed transcript</small>
              “{preview.transcript}”
            </div>
            <div className="showcase-scores">
              <div className="mini-meter">
                <span>Conceptual Understanding</span>
                <strong>{preview.conceptScore} / 100</strong>
                <div className="mini-meter-bar">
                  <i style={{ width: `${preview.conceptScore}%` }} />
                </div>
              </div>
              <div className="mini-meter eng">
                <span>English Expression</span>
                <strong>{preview.englishScore === null ? 'Unassessed' : `${preview.englishScore} / 100`}</strong>
                <div className="mini-meter-bar">
                  <i style={{ width: `${preview.englishScore ?? 0}%` }} />
                </div>
              </div>
            </div>
            <p className="showcase-note">{preview.feedback}</p>
          </div>
        </div>
      </section>

      {topics.length > 0 && (
        <section className="wrap section-block" style={{ paddingTop: 10 }}>
          <div className="section-title">
            <span className="eyebrow">CURRICULUM CATALOGUE</span>
            <h2>Nine Class 11 Physics lessons ready to practise.</h2>
            <p>Pick any Laws of Motion topic to start with bilingual explanations and weighted rubric feedback.</p>
          </div>
          <div className="curriculum-grid">
            {topics.map((topic, index) => (
              <article className="topic-card" key={topic.id}>
                <div>
                  <div className="topic-card-top">
                    <span className="topic-index">Lesson {String(index + 1).padStart(2, '0')}</span>
                    <span className="pill-tag navy">
                      <Layers size={12} /> {topic.rubric.length} criteria
                    </span>
                  </div>
                  <h3 style={{ marginTop: 12 }}>{topic.title}</h3>
                  <div className="topic-terms" style={{ marginTop: 10 }}>
                    {topic.terms.slice(0, 3).map(term => (
                      <span key={term}>{term}</span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  className="topic-cta"
                  style={{ background: 'none', border: 0, padding: 0, width: 'fit-content' }}
                  onClick={() => startTopic(topic.id)}
                >
                  Open in workspace <ArrowRight size={15} />
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="vision">
        <div className="wrap vision-grid">
          <div>
            <span className="eyebrow">OUR VISION</span>
            <h2 style={{ marginTop: 8 }}>A student’s language should open doors to learning.</h2>
            <div className="vision-metrics">
              <div className="vision-stat">
                <strong>100–200</strong>
                <span>Initial pilot learners</span>
              </div>
              <div className="vision-stat">
                <strong>3–5</strong>
                <span>Partner pilot schools</span>
              </div>
              <div className="vision-stat">
                <strong>10,000</strong>
                <span>Two-year student goal</span>
              </div>
            </div>
          </div>
          <div>
            <p>
              LangBridge helps first-generation and regional-language learners show what they know in science while
              building academic English at their own pace.
            </p>
            <p>
              We aim to pilot with 100–200 students across three to five schools and reach 10,000 students through
              educational partnerships over two years.
            </p>
            <div className="actions" style={{ marginTop: 22 }}>
              <a className="button primary" href="#/learn">
                Try the workspace <ArrowRight size={17} />
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export function App() {
  const [route, setRoute] = useState(() => location.hash.slice(1) || '/')
  const [topics, setTopics] = useState<Topic[]>([])
  const [topicError, setTopicError] = useState('')
  const [epoch, setEpoch] = useState(0)
  const [online, setOnline] = useState(navigator.onLine)

  const loadTopics = () => {
    setTopicError('')
    api<Topic[]>('topics')
      .then(setTopics)
      .catch(error => setTopicError(error.message))
  }

  useEffect(() => {
    function navigate() {
      setRoute(location.hash.slice(1) || '/')
      window.scrollTo(0, 0)
    }
    const connection = () => setOnline(navigator.onLine)
    window.addEventListener('hashchange', navigate)
    window.addEventListener('online', connection)
    window.addEventListener('offline', connection)
    loadTopics()
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('online', connection)
      window.removeEventListener('offline', connection)
    }
  }, [])

  function resetLocal() {
    for (const key of ['session', 'draft', 'pending', 'selection']) keep(key, null)
    setEpoch(value => value + 1)
  }

  function startTopic(topicId: string) {
    const prev = read<{ topic: string; language: 'en' | 'ta' | 'hi'; stage: Stage }>('selection', {
      topic: 'third-law',
      language: 'ta',
      stage: 'learn',
    })
    keep('selection', { ...prev, topic: topicId, stage: 'learn' })
    setEpoch(value => value + 1)
    location.hash = '/learn'
  }

  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={event => {
          event.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to content
      </a>
      <header className="topbar">
        <div className="wrap header-row">
          <a className="brand" href="#/" aria-label="LangBridge AI home">
            <span className="brand-icon">
              <Waves size={21} />
            </span>
            <span>
              LangBridge <b>AI</b>
            </span>
          </a>
          <nav aria-label="Main navigation">
            {routes.map(([url, label]) => (
              <a key={url} href={'#' + url} aria-current={route === url ? 'page' : undefined}>
                {label}
              </a>
            ))}
          </nav>
          <div className="header-right">
            <span className="header-pill">
              <i className="pulse-dot" aria-hidden="true" /> Local Engine
            </span>
            <a className="button primary small header-cta" href="#/learn">
              Start Learning
            </a>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {route !== '/' && !online && (
          <div className="wrap" style={{ paddingTop: 14 }}>
            <p className="notice warning" role="status">
              You’re offline. Your draft will stay in this browser until you can retry.
            </p>
          </div>
        )}
        {route === '/learn' ? (
          <Learn key={epoch} topics={topics} topicError={topicError} retryTopics={loadTopics} online={online} />
        ) : route === '/progress' ? (
          <ProgressPage topics={topics} resetLocal={resetLocal} />
        ) : route === '/voice' ? (
          <Voice />
        ) : (
          <Home topics={topics} startTopic={startTopic} />
        )}
      </main>
      <footer>
        <div className="wrap footer">
          <span>
            <GraduationCap size={20} /> <strong>LangBridge AI</strong>
          </span>
          <p>Breaking Language Barriers, Empowering Education</p>
          <a href="#/voice">
            <CircleHelp size={16} /> Voice Setup
          </a>
        </div>
      </footer>
    </>
  )
}
