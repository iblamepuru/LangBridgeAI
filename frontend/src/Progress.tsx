import { BookOpen, ChartNoAxesCombined, History, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from './api'
import { ScoreTile } from './ScoreTile'
import type { Progress, Topic } from './types'

export function ProgressPage({topics, resetLocal}: {topics:Topic[];resetLocal:()=>void}) {
  const [data, setData] = useState<Progress|null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const title = (id:string) => topics.find(topic => topic.id === id)?.title || id
  const load = () => {
    setError('')
    api<Progress>('progress').then(setData).catch(problem => setError(problem.message))
  }
  useEffect(load, [])
  async function clear() {
    setBusy(true)
    setError('')
    try {
      await api('progress','DELETE',{confirmed:true})
      resetLocal()
      setConfirm(false)
      setMessage('Your learning progress and saved transcripts were cleared.')
      load()
    } catch (problem) { setError((problem as Error).message) }
    finally { setBusy(false) }
  }
  const latestConcept = data?.recent.find(row => row.concept !== null)?.concept ?? null
  const latestEnglish = data?.recent.find(row => row.english !== null)?.english ?? null
  const date = new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'})

  return <div className="wrap screen">
    <div className="page-title"><div><span className="eyebrow">YOUR LEARNING RECORD</span><h1>My progress</h1><p>See the separate scores from your confirmed responses.</p></div><a className="button primary" href="#/learn"><BookOpen size={18}/> Continue learning</a></div>
    {error && <div className="notice warning actions" role="alert">{error}<button className="button secondary small" onClick={load}>Retry</button></div>}
    {message && <p className="notice success" role="status">{message}</p>}
    {!data && !error && <p className="empty" role="status">Loading your progress…</p>}
    {data && <>
      <div className="metrics"><div className="score-tile"><span><History size={18}/> Completed sessions</span><strong>{data.completed}</strong><small>{data.sessions} started · {data.topics.length} topics attempted</small></div><ScoreTile type="concept" score={latestConcept}/><ScoreTile type="english" score={latestEnglish}/></div>
      <section className="card tool-panel"><h2><ChartNoAxesCombined size={21}/> Topic scores</h2>
        {data.topics.length ? <div className="table-wrap"><table><thead><tr><th>Topic</th><th>Concept</th><th>English</th></tr></thead><tbody>
          {data.topics.map(item => <tr key={item.topic_id}><td>{title(item.topic_id)}</td><td>{item.latest_concept === null ? '—' : item.latest_concept+'%'}</td><td>{item.latest_english === null ? '—' : item.latest_english+'%'}</td></tr>)}
        </tbody></table></div> : <p className="muted">Complete a concept or English activity to see your scores.</p>}
      </section>
      <div className="tools-grid">
        <section className="card tool-panel"><h2>Misconceptions observed</h2>{data.misconceptions.length ?
          <ul>{data.misconceptions.map(item => <li key={item}>{item}</li>)}</ul> : <p className="muted">No misconceptions recorded in recent activities.</p>}</section>
        <section className="card tool-panel"><h2>Recommended revision</h2>{data.revision.length ?
          <ul>{data.revision.map(item => <li key={item.topic_id}><strong>{title(item.topic_id)}</strong><p>{item.guidance}</p></li>)}</ul> : <p className="muted">Revision suggestions appear after an answer misses part of a rubric.</p>}</section>
      </div>
      <section className="card tool-panel"><div className="panel-heading"><h2>Recent activity</h2>
        {data.sessions > 0 && <button type="button" className="button secondary small" onClick={() => setConfirm(true)}><Trash2 size={17}/> Clear progress</button>}
      </div>
        {confirm && <div className="notice warning"><p>Clear this browser’s sessions, transcripts and scores?</p><div className="actions"><button className="button danger" disabled={busy} onClick={clear}>Confirm deletion</button><button className="button secondary" disabled={busy} onClick={() => setConfirm(false)}>Cancel</button></div></div>}
        {data.recent.length ? <div className="table-wrap"><table><thead><tr><th>When</th><th>Topic</th><th>Activity</th><th>Concept</th><th>English</th></tr></thead><tbody>
          {data.recent.map(item => <tr key={item.id}><td>{date.format(new Date(item.at))}</td><td>{title(item.topic_id)}</td><td>{item.kind}</td><td>{item.concept ?? '—'}</td><td>{item.english ?? '—'}</td></tr>)}
        </tbody></table></div> : <p className="muted">No learning activity yet.</p>}
      </section>
    </>}
  </div>
}
