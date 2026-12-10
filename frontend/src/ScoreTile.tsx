import { Brain, Languages } from 'lucide-react'

const RADIUS = 21
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function ScoreTile({ type, score }: { type: 'concept' | 'english'; score: number | null }) {
  const concept = type === 'concept'
  const label = concept ? 'Conceptual Understanding' : 'English Expression'
  const progress = score === null ? 0 : Math.max(0, Math.min(100, score))
  const offset = CIRCUMFERENCE * (1 - progress / 100)

  return (
    <div className={'score-tile ' + type}>
      <div className="score-tile-top">
        <span>
          {concept ? <Brain size={18} /> : <Languages size={18} />}
          {label}
        </span>
        {score !== null && (
          <span className={concept ? 'pill-tag' : 'pill-tag violet'} style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
            {score >= 75 ? 'Strong' : score >= 40 ? 'Building' : 'Emerging'}
          </span>
        )}
      </div>

      <div className="score-tile-body">
        <div>
          <strong>
            {score === null ? '—' : score}
            {score !== null && <small> / 100</small>}
          </strong>
          {score === null && (
            <small style={{ display: 'block', marginTop: 4 }}>
              {concept ? 'Concept not assessed yet' : 'English expression not assessed yet'}
            </small>
          )}
        </div>

        <svg className="score-ring" viewBox="0 0 52 52" aria-hidden="true">
          <circle className="track" cx="26" cy="26" r={RADIUS} />
          <circle
            className="fill"
            cx="26"
            cy="26"
            r={RADIUS}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
            style={{ opacity: score === null ? 0.12 : 1 }}
          />
        </svg>
      </div>

      {score !== null && <progress value={score} max={100} aria-label={label} />}
    </div>
  )
}
