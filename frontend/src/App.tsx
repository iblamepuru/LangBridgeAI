import { AudioLines, BarChart3, BookOpen, CircleHelp, Globe2, GraduationCap, Headphones, Mic, Waves } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Learn } from './Learn'
import { ProgressPage } from './Progress'
import { Voice } from './Voice'
import { api, keep } from './api'
import type { Topic } from './types'

const routes = [['/', 'Home'], ['/learn', 'Learn'], ['/progress', 'Progress'], ['/voice', 'Voice Setup']] as const

function Home() {
  const steps = [
    { icon: Mic, title: 'Speak naturally', copy: 'Use Wispr Flow to dictate in the language you think in. Review what it transcribed before sending.' },
    { icon: BookOpen, title: 'Understand the concept', copy: 'Read or hear a short lesson and try explaining the physics in your own words.' },
    { icon: BarChart3, title: 'Practise and track', copy: 'Try an English explanation and see your two skill scores separately.' },
  ]
  return <>
    <section className="hero">
      <div className="wrap hero-grid">
        <div>
          <div className="badge"><span /> Local Learning Mode — No API key required</div>
          <h1>Learn in your<br /> <em>own words.</em></h1>
          <p className="pitch">Understand physics in the language you think in. Build the confidence to explain it in English.</p>
          <div className="actions hero-actions"><a className="button primary" href="#/learn"><Mic size={19} /> Start Learning</a><a className="button secondary" href="#/voice"><Headphones size={18} /> Voice Setup</a></div>
          <div className="language-list"><Globe2 size={16} /> English <b /> <span lang="ta">தமிழ்</span> <b /> <span lang="hi">हिन्दी</span> <b /> Mixed-language input</div>
        </div>
        <div className="hero-visual">
          <img src="/learning.webp" alt="A student writes notes at her desk in a sunlit study." />
          <div className="hero-note"><span className="feature"><AudioLines size={23} /></span><div><strong>Example transcript</strong><span lang="ta">“Newton’s third law தமிழ்ல explain பண்ணுங்க.”</span></div></div>
        </div>
      </div>
    </section>
    <section className="wrap how">
      <div className="section-title"><span className="eyebrow">HOW IT WORKS</span><h2>From speaking to understanding.</h2></div>
      <div className="cards-three">{steps.map(({icon:Icon,title,copy}, index) => <article className="card feature-card" key={title}><div className={'feature hue-' + index}><Icon size={24}/></div><h3>{title}</h3><p>{copy}</p></article>)}</div>
    </section>
    <section className="vision"><div className="wrap vision-grid"><div><span className="eyebrow">OUR VISION</span><h2>A student’s language should open doors to learning.</h2></div>
      <div><p>LangBridge helps first-generation and regional-language learners show what they know in science while building academic English at their own pace.</p><p>We aim to pilot with 100–200 students across three to five schools and reach 10,000 students through educational partnerships over two years.</p></div></div></section>
  </>
}

export function App() {
  const [route, setRoute] = useState(() => location.hash.slice(1) || '/')
  const [topics, setTopics] = useState<Topic[]>([])
  const [topicError, setTopicError] = useState('')
  const [epoch, setEpoch] = useState(0)
  const [online, setOnline] = useState(navigator.onLine)
  const loadTopics = () => {
    setTopicError('')
    api<Topic[]>('topics').then(setTopics).catch(error => setTopicError(error.message))
  }

  useEffect(() => {
    function navigate() { setRoute(location.hash.slice(1) || '/'); window.scrollTo(0,0) }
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
    for (const key of ['session','draft','pending','selection']) keep(key, null)
    setEpoch(value => value + 1)
  }

  return <>
    <a className="skip" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
    <header className="topbar"><div className="wrap header-row">
      <a className="brand" href="#/" aria-label="LangBridge AI home"><span className="brand-icon"><Waves size={22} /></span><span>LangBridge <b>AI</b></span></a>
      <nav aria-label="Main navigation">{routes.map(([url,label]) => <a key={url} href={'#'+url} aria-current={route === url ? 'page' : undefined}>{label}</a>)}</nav>
      <a className="button primary header-cta" href="#/learn">Start Learning</a>
    </div></header>
    <main id="main" tabIndex={-1}>
      {route !== '/' && !online && <div className="wrap"><p className="notice warning" role="status">You’re offline. Your draft will stay in this browser until you can retry.</p></div>}
      {route === '/learn' ? <Learn key={epoch} topics={topics} topicError={topicError} retryTopics={loadTopics} online={online} />
        : route === '/progress' ? <ProgressPage topics={topics} resetLocal={resetLocal} />
        : route === '/voice' ? <Voice />
        : <Home />}
    </main>
    <footer><div className="wrap footer"><span><GraduationCap size={20} /> <strong>LangBridge AI</strong></span><p>Breaking Language Barriers, Empowering Education</p><a href="#/voice"><CircleHelp size={16} /> Voice Setup</a></div></footer>
  </>
}
