import { Brain, Languages } from 'lucide-react'

export function ScoreTile({ type, score }: { type: 'concept' | 'english'; score: number | null }) {
  const concept = type === 'concept'
  return <div className={'score-tile '+type}>
    <span>{concept ? <Brain size={18} /> : <Languages size={18} />}{concept ? 'Conceptual Understanding' : 'English Expression'}</span>
    <strong>{score === null ? '—' : score}{score !== null && <small> / 100</small>}</strong>
    {score === null ? <small>{concept ? 'Concept not assessed yet' : 'English expression not assessed yet'}</small> : <progress value={score} max={100} aria-label={concept ? 'Conceptual Understanding' : 'English Expression'} />}
  </div>
}
