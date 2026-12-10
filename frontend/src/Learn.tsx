import {
  AudioLines,
  BookOpen,
  Check,
  CircleCheck,
  CircleDashed,
  CircleHelp,
  CornerDownLeft,
  ExternalLink,
  Headphones,
  MessageSquareText,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Waves,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ScoreTile } from './ScoreTile'
import { ApiError, api, keep, read, requestId } from './api'
import { useSpeech } from './speech'
import { languages, type Language, type Reply, type Stage, type Topic, type Turn } from './types'

type Selection = { topic: string; language: Language; stage: Stage }
type Pending = Selection & { id: string; text: string }
const DEFAULT: Selection = { topic: 'third-law', language: 'ta', stage: 'learn' }
const route: Record<Stage, string> = { learn: 'learn', concept: 'assess', english: 'english-practice' }
const stageName: Record<Stage, string> = { learn: 'Ask a question', concept: 'Concept answer', english: 'English practice' }
const languageLabel: Record<Language, string> = { en: 'English', ta: 'தமிழ்', hi: 'हिन्दी' }

const examples = {
  question: 'Newton’s third law எனக்கு புரியல, தமிழ்ல explain பண்ணுங்க.',
  partial: 'Wall நம்மள opposite directionல push பண்ணும்.',
  improved: 'Wall நம்மள equal force-ல opposite directionல push பண்ணும்.',
  english: 'When I push on a wall, the wall pushes back with an equal force in the opposite direction. The forces act on different objects.',
}

const journeySteps: { stage: Stage; num: number; title: string; subtitle: string }[] = [
  { stage: 'learn', num: 1, title: 'Understand', subtitle: 'Ask in any language' },
  { stage: 'concept', num: 2, title: 'Concept Check', subtitle: 'Explain physics freely' },
  { stage: 'english', num: 3, title: 'English Bridge', subtitle: 'Practise clear terms' },
]

function LearningReply({
  turn,
  play,
  correction,
}: {
  turn: Turn
  play: (text: string, language: Language) => void
  correction: (copy: string) => void
}) {
  const { reply } = turn
  return (
    <article className="turn">
      <p className="student">{turn.transcript}</p>
      <div className="lesson-response">
        <div className="response-head">
          <div className="response-title">
            <span className="response-badge">
              <Waves size={14} />
            </span>
            LangBridge lesson
          </div>
          <span className="pill-tag">{languageLabel[reply.language]}</span>
        </div>

        <p className="lesson-message" lang={reply.language}>
          {reply.message}
        </p>

        {reply.concept && (
          <details className="evidence">
            <summary>
              <span>Rubric evidence · {reply.concept.score}/100</span>
            </summary>
            <ul>
              {reply.concept.evidence.map(item => (
                <li key={item.concept}>
                  <span style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    {item.quote ? (
                      <CircleCheck size={16} style={{ color: 'var(--teal)', flex: 'none', marginTop: 2 }} />
                    ) : (
                      <CircleDashed size={16} style={{ color: 'var(--muted)', flex: 'none', marginTop: 2 }} />
                    )}
                    <span>
                      {item.concept}
                      {item.quote && <small>“{item.quote}”</small>}
                    </span>
                  </span>
                  <strong>
                    {item.quote ? item.weight : 0}/{item.weight}
                  </strong>
                </li>
              ))}
            </ul>
            {reply.concept.misconceptions.length > 0 && (
              <p className="notice warning">Revisit · {reply.concept.misconceptions.join(' · ')}</p>
            )}
            <p className="muted" style={{ fontSize: '0.88rem' }}>
              {reply.concept.revision}
            </p>
          </details>
        )}

        {reply.english && (
          <details className="evidence">
            <summary>
              <span>English expression feedback · {reply.english.score}/100</span>
            </summary>
            <p className="muted" style={{ fontSize: '0.84rem', marginTop: 8 }}>
              Basic rule-based approximation from the confirmed text.
            </p>
            <ul>
              {Object.entries(reply.english.dimensions).map(([label, met]) => (
                <li key={label}>
                  <span>{label}</span>
                  <strong style={{ color: met ? 'var(--teal)' : 'var(--amber-ink)' }}>
                    {met ? 'Met' : 'Practise'}
                  </strong>
                </li>
              ))}
            </ul>
            <p className="muted" style={{ fontSize: '0.88rem' }}>
              {reply.english.feedback}
            </p>
          </details>
        )}

        {reply.model && (
          <div className="model" lang="en">
            <h3>English model answer</h3>
            <p>{reply.model}</p>
            <div className="term-list">
              {reply.terms.map(term => (
                <span key={term}>{term}</span>
              ))}
            </div>
          </div>
        )}

        {reply.follow_up && (
          <p className="follow-up">
            <CircleHelp size={18} />
            <span>{reply.follow_up}</span>
          </p>
        )}

        <div className="actions response-actions">
          <button type="button" className="button ghost small" onClick={() => play(reply.message, reply.language)}>
            <Headphones size={16} /> Listen
          </button>
          {reply.suggestion && (
            <button type="button" className="button secondary small" onClick={() => correction(reply.suggestion!)}>
              Use suggested correction
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

export function Learn({
  topics,
  topicError,
  retryTopics,
  online,
}: {
  topics: Topic[]
  topicError: string
  retryTopics: () => void
  online: boolean
}) {
  const [selection, setSelection] = useState(() => read('selection', DEFAULT))
  const [draft, setDraft] = useState(() => read('draft', ''))
  const [reviewed, setReviewed] = useState<string | null>(null)
  const [session, setSession] = useState<string | null>(() => read('session', null))
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const [restoring, setRestoring] = useState(() => Boolean(read('session', null)))
  const [error, setError] = useState('')
  const [alert, setAlert] = useState('')
  const guard = useRef(false)
  const pending = useRef<Pending | null>(read('pending', null))
  const field = useRef<HTMLTextAreaElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const speech = useSpeech()

  useEffect(() => {
    if (!session) return
    let alive = true
    api<{ turns: Turn[] }>('session/' + session)
      .then(data => {
        if (!alive) return
        setTurns(data.turns)
        if (pending.current && data.turns.some(turn => turn.id === pending.current?.id)) {
          pending.current = null
          setDraft('')
          keep('draft', '')
          keep('pending', null)
        }
      })
      .catch((problem: ApiError) => {
        if (!alive) return
        if (problem.status === 404) {
          setSession(null)
          keep('session', null)
        } else setError(problem.message)
      })
      .finally(() => {
        if (alive) setRestoring(false)
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [turns.length])

  function update(next: Selection) {
    setSelection(next)
    keep('selection', next)
  }

  function edit(text: string) {
    setDraft(text)
    keep('draft', text)
    setReviewed(null)
    setAlert('')
    setError('')
    if (pending.current?.text !== text.trim()) {
      pending.current = null
      keep('pending', null)
    }
  }

  function sample(text: string, stage: Stage) {
    update({ ...selection, topic: 'third-law', stage })
    edit(text)
    field.current?.focus()
  }

  async function submit() {
    if (guard.current || restoring) return
    const text = draft.trim()
    if (!text) {
      setAlert('Focus the field and dictate an answer, or type a short sentence.')
      field.current?.focus()
      return
    }
    if (reviewed !== draft) {
      setReviewed(draft)
      setAlert('')
      return
    }
    if (!online) return
    setError('')
    guard.current = true
    setBusy(true)
    let item = pending.current
    if (
      !item ||
      item.text !== text ||
      item.stage !== selection.stage ||
      item.topic !== selection.topic ||
      item.language !== selection.language
    ) {
      item = { ...selection, id: requestId(), text }
      pending.current = item
      keep('pending', item)
    }
    try {
      let id = session
      if (!id) {
        const created = await api<{ id: string }>('session', 'POST', { request_id: requestId() })
        id = created.id
        setSession(id)
        keep('session', id)
      }
      const reply = await api<Reply>(route[item.stage], 'POST', {
        session_id: id,
        request_id: item.id,
        topic_id: item.topic,
        language: item.language,
        transcript: item.text,
        confirmed: true,
      })
      const turn = { id: item.id, transcript: item.text, reply }
      setTurns(rows => (rows.some(row => row.id === turn.id) ? rows : [...rows, turn]))
      update({ topic: reply.topic_id, language: reply.language, stage: reply.next_stage })
      edit('')
      if (reply.command === 'progress') location.hash = '/progress'
      else if (reply.command === 'slow') speech.setRate(0.75)
      else if (speech.auto && ['question', 'explanation', 'assessment'].includes(reply.kind)) {
        speech.play(reply.message, reply.language)
      }
    } catch (problem) {
      if (problem instanceof ApiError && problem.status === 404 && problem.message.includes('session')) {
        setSession(null)
        keep('session', null)
      }
      setError((problem as Error).message)
    } finally {
      guard.current = false
      setBusy(false)
    }
  }

  const topic = topics.find(item => item.id === selection.topic)
  const lastConcept = [...turns]
    .reverse()
    .find(turn => turn.reply.topic_id === selection.topic && turn.reply.concept)?.reply.concept
  const lastEnglish = [...turns]
    .reverse()
    .find(turn => turn.reply.topic_id === selection.topic && turn.reply.english)?.reply.english
  const lastSpoken = [...turns]
    .reverse()
    .find(turn => ['explanation', 'question', 'assessment'].includes(turn.reply.kind))?.reply
  const confirm = reviewed === draft && reviewed !== null
  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0

  return (
    <div className="wrap screen">
      <div className="page-title">
        <div>
          <span className="eyebrow">CLASS 11 PHYSICS</span>
          <h1>Learning workspace</h1>
          <p>Dictate or type in the language you’re comfortable with.</p>
        </div>
        <span className="badge">
          <span /> Local Learning Mode
        </span>
      </div>

      <div className="stepper-bar" aria-label="Learning flow">
        {journeySteps.map(step => {
          const active = selection.stage === step.stage
          return (
            <div
              key={step.stage}
              className={`step-pill ${active ? 'active' : ''} ${step.stage === 'english' ? 'stage-english' : ''}`}
            >
              <span className="step-dot">{step.num}</span>
              <div>
                <div>{step.title}</div>
                <small>{step.subtitle}</small>
              </div>
            </div>
          )
        })}
      </div>

      {topicError && (
        <div className="notice warning actions" role="alert">
          {topicError}
          <button type="button" className="button secondary small" onClick={retryTopics}>
            Retry topic list
          </button>
        </div>
      )}

      <div className="workspace-grid">
        <div className="learning-main">
          <section
            className={`card composer ${selection.stage === 'english' ? 'stage-english' : ''}`}
            aria-label="Transcript input"
          >
            <div className="composer-title">
              <div className="composer-title-left">
                <span className={`feature ${selection.stage === 'english' ? 'hue-1' : ''}`}>
                  <Mic size={23} />
                </span>
                <div>
                  <h2>{stageName[selection.stage]}</h2>
                  <p>Focus the field, then use your Wispr Flow shortcut or type.</p>
                </div>
              </div>
              <span className={selection.stage === 'english' ? 'pill-tag violet' : 'pill-tag'}>
                <Sparkles size={12} /> {topic?.title || 'Newton’s Third Law'}
              </span>
            </div>

            <div className="stage-row" role="group" aria-label="Activity">
              {Object.entries(stageName).map(([id, label]) => (
                <button
                  type="button"
                  disabled={busy}
                  key={id}
                  aria-pressed={selection.stage === id}
                  onClick={() => {
                    setReviewed(null)
                    update({ ...selection, stage: id as Stage })
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <form
              onSubmit={event => {
                event.preventDefault()
                void submit()
              }}
            >
              <label htmlFor="transcript">Dictated transcript</label>
              <textarea
                id="transcript"
                ref={field}
                value={draft}
                rows={4}
                maxLength={1500}
                readOnly={confirm || busy}
                placeholder="Focus here, then dictate or type…"
                onChange={event => edit(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                    event.preventDefault()
                    void submit()
                  }
                }}
              />
              <div className="transcript-hint">
                <a href="#/voice">Wispr Flow setup</a>
                <span>
                  <span className="muted" style={{ fontSize: '0.8rem' }}>
                    {wordCount > 0 ? `${wordCount} words` : 'Ready for dictation'}
                  </span>
                  <span className="kbd-chip">
                    <CornerDownLeft size={13} /> Ctrl / ⌘ + Enter
                  </span>
                </span>
              </div>

              {confirm && (
                <p className="notice success" role="status">
                  <Check size={17} /> Review the wording above before sending it.
                </p>
              )}
              {alert && (
                <p className="notice warning" role="alert">
                  {alert}
                </p>
              )}
              {error && (
                <p className="notice warning" role="alert">
                  {error}
                </p>
              )}

              <div className="actions submit-row">
                <div className="actions">
                  {confirm && (
                    <button
                      type="button"
                      className="button secondary"
                      disabled={busy}
                      onClick={() => {
                        setReviewed(null)
                        field.current?.focus()
                      }}
                    >
                      Edit transcript
                    </button>
                  )}
                  {draft && (
                    <button
                      type="button"
                      className="button ghost"
                      disabled={busy}
                      onClick={() => {
                        edit('')
                        field.current?.focus()
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <button type="submit" className="button primary" disabled={busy || restoring || (confirm && !online)}>
                  {confirm ? <Send size={17} /> : <Check size={17} />}
                  {busy
                    ? 'Sending…'
                    : confirm
                      ? error
                        ? 'Retry submission'
                        : 'Confirm and send'
                      : 'Review transcript'}
                </button>
              </div>
            </form>

            <div className="samples" aria-label="Newton’s third law sample transcripts">
              <span>Third law samples</span>
              {[
                ['Tamil question', 'question', 'learn'],
                ['Partial answer', 'partial', 'concept'],
                ['Improved answer', 'improved', 'concept'],
                ['English answer', 'english', 'english'],
              ].map(([label, id, stage]) => (
                <button
                  key={id}
                  type="button"
                  className="button secondary small"
                  disabled={busy}
                  onClick={() => sample(examples[id as keyof typeof examples], stage as Stage)}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          <section className="card history-card" aria-labelledby="history-heading">
            <div className="history-card-head">
              <h2 id="history-heading" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MessageSquareText size={19} style={{ color: 'var(--teal)' }} /> Conversation history
              </h2>
              {turns.length > 0 && (
                <span className="pill-tag navy">
                  {turns.length} {turns.length === 1 ? 'turn' : 'turns'}
                </span>
              )}
            </div>
            <div className="history" ref={log} role="log" aria-live="polite">
              {restoring ? (
                <p className="empty">Restoring your lesson…</p>
              ) : turns.length === 0 ? (
                <p className="empty">Choose a topic and ask about it. You can also try a sample transcript above.</p>
              ) : (
                turns.map(turn => (
                  <LearningReply
                    key={turn.id}
                    turn={turn}
                    play={speech.play}
                    correction={copy => {
                      edit(copy)
                      field.current?.focus()
                    }}
                  />
                ))
              )}
            </div>
          </section>
        </div>

        <aside className="learning-side">
          <section className="card side-panel">
            <h2>
              <BookOpen size={19} /> Lesson settings
            </h2>
            <label htmlFor="topic">
              Topic
              <select
                id="topic"
                value={selection.topic}
                disabled={busy}
                onChange={event => {
                  setReviewed(null)
                  update({ ...selection, topic: event.target.value, stage: 'learn' })
                }}
              >
                {!topic && (
                  <option value={selection.topic}>
                    {selection.topic === 'third-law' ? 'Newton’s Third Law' : selection.topic}
                  </option>
                )}
                {topics.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <label htmlFor="language">
              Explanation language
              <select
                id="language"
                value={selection.language}
                disabled={busy}
                onChange={event => {
                  setReviewed(null)
                  update({ ...selection, language: event.target.value as Language })
                }}
              >
                {languages.map(language => (
                  <option key={language.id} value={language.id}>
                    {language.name}
                  </option>
                ))}
              </select>
            </label>
            {topic && (
              <>
                <div className="topic-terms">
                  {topic.terms.slice(0, 4).map(term => (
                    <span key={term}>{term}</span>
                  ))}
                </div>
                <a className="quiet" href={topic.source} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem' }}>
                  Curriculum reference <ExternalLink size={13} />
                </a>
              </>
            )}
          </section>

          <section className="card side-panel">
            <h2>
              <AudioLines size={19} /> Playback
              {speech.state === 'playing' && (
                <span className="eq-bars" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </h2>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={speech.auto}
                onChange={event => speech.setAuto(event.target.checked)}
              />{' '}
              Read responses aloud
            </label>
            <label htmlFor="speed">
              Speech speed
              <select
                id="speed"
                value={speech.rate}
                onChange={event => speech.setRate(Number(event.target.value))}
              >
                {[0.75, 1, 1.25, 1.5].map(rate => (
                  <option key={rate} value={rate}>
                    {rate}×
                  </option>
                ))}
              </select>
            </label>
            <div className="audio-tools actions">
              <button
                type="button"
                title="Play explanation"
                aria-label="Play explanation"
                disabled={!lastSpoken}
                onClick={() => lastSpoken && speech.play(lastSpoken.message, lastSpoken.language)}
              >
                <Play size={17} />
              </button>
              <button
                type="button"
                title="Pause or resume"
                aria-label={speech.state === 'paused' ? 'Resume audio' : 'Pause audio'}
                disabled={speech.state === 'idle'}
                onClick={speech.toggle}
              >
                <Pause size={17} />
              </button>
              <button
                type="button"
                title="Replay"
                aria-label="Replay audio"
                disabled={!speech.canReplay}
                onClick={speech.replay}
              >
                <RotateCcw size={17} />
              </button>
              <button
                type="button"
                title="Stop"
                aria-label="Stop audio"
                disabled={speech.state === 'idle'}
                onClick={speech.stop}
              >
                <Square size={16} />
              </button>
            </div>
            {speech.status && (
              <p className="audio-status" role="status">
                {speech.status}
              </p>
            )}
          </section>

          <section className="side-scores" aria-label="Assessment indicators">
            <ScoreTile type="concept" score={lastConcept?.score ?? null} />
            <ScoreTile type="english" score={lastEnglish?.score ?? null} />
            <small>Practice feedback for the selected topic. English scoring uses the confirmed transcript.</small>
          </section>
        </aside>
      </div>
    </div>
  )
}
