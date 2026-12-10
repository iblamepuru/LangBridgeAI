import { AudioLines, Check, ExternalLink, Globe2, Keyboard, Mic, Smartphone } from 'lucide-react'
import { useState } from 'react'

const platforms = {
  Windows: {
    keys: ['Ctrl', 'Windows'],
    copy: 'Focus the transcript field. Hold your configured Wispr Flow Push to Talk shortcut, typically Ctrl + Windows, then release to insert text.',
  },
  Mac: {
    keys: ['Fn', 'Ctrl + Option'],
    copy: 'Focus the transcript field. Hold your configured shortcut, typically Fn on Apple keyboards or Ctrl + Option on keyboards without Apple Fn, then release.',
  },
  iPhone: {
    keys: ['Flow Keyboard', 'Mic'],
    copy: 'Enable the Flow keyboard with the requested permissions. Focus a text field, switch to the Flow keyboard, then use its microphone and checkmark.',
  },
  Android: {
    keys: ['Flow Bubble', 'Done'],
    copy: 'Finish Wispr Flow setup and grant the requested permissions. Focus a field with the keyboard visible, then use the Flow Bubble and tap Done.',
  },
} as const

export function Voice() {
  const [platform, setPlatform] = useState<keyof typeof platforms>('Windows')
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState('')
  const active = platforms[platform]

  return (
    <div className="wrap screen">
      <div className="page-title">
        <div>
          <span className="eyebrow">DICTATION AND AUDIO</span>
          <h1>Voice Setup</h1>
          <p>Practise dictating into an editable field before you start a lesson.</p>
        </div>
        <a className="button secondary" href="#/learn">
          <Mic size={17} /> Open workspace
        </a>
      </div>

      <div className="tools-grid">
        <section className="card tool-panel">
          <span className="feature">
            <AudioLines size={24} />
          </span>
          <h2>Set up Wispr Flow</h2>
          <p className="muted">
            Install Wispr Flow and finish setup separately. It inserts text into the focused field in LangBridge.
          </p>
          <a className="button primary" href="https://wisprflow.ai/" target="_blank" rel="noreferrer">
            Get Wispr Flow <ExternalLink size={16} />
          </a>
          <div className="stage-row" role="group" aria-label="Platform">
            {Object.keys(platforms).map(item => (
              <button
                key={item}
                type="button"
                aria-pressed={platform === item}
                onClick={() => setPlatform(item as keyof typeof platforms)}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="kbd-row" aria-label="Shortcut hint">
            <span className="muted" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
              Shortcut / Trigger:
            </span>
            {active.keys.map(key => (
              <span key={key} className="keycap">
                {key}
              </span>
            ))}
          </div>
          <p className="callout">
            {platform === 'iPhone' || platform === 'Android' ? <Smartphone size={19} /> : <Keyboard size={19} />}{' '}
            <span>{active.copy}</span>
          </p>
          <a
            className="quiet"
            href="https://docs.wisprflow.ai/articles/6409258247-starting-your-first-dictation"
            target="_blank"
            rel="noreferrer"
          >
            Official dictation instructions
          </a>
        </section>

        <section className="card tool-panel">
          <span className="feature hue-1">
            <Globe2 size={24} />
          </span>
          <h2>Languages and corrections</h2>
          <p className="muted">
            Choose recognition languages in Wispr Flow. Select Tamil explicitly for Tamil dictation and Hinglish for
            mixed Hindi–English. Choose your explanation language separately in LangBridge.
          </p>
          <div className="topic-terms">
            <span>English (en-IN)</span>
            <span lang="ta">தமிழ் · Tamil</span>
            <span lang="hi">हिन्दी · Hinglish</span>
          </div>
          <p className="muted">
            Review the result before confirming. For a misheard word, edit the text or dictate a shorter sentence. You
            can also type or paste a response.
          </p>
          <a
            className="quiet"
            href="https://docs.wisprflow.ai/articles/3191899797"
            target="_blank"
            rel="noreferrer"
          >
            Official language settings
          </a>
        </section>
      </div>

      <section className="card tool-panel test-voice">
        <div className="panel-heading">
          <h2>Test your transcript</h2>
          <span className="pill-tag">Local sandbox</span>
        </div>
        <p className="muted">
          Try this sentence. “The two forces act on different objects.” The test field stays on this page.
        </p>
        <label htmlFor="test-transcript">Dictation test</label>
        <textarea
          id="test-transcript"
          rows={3}
          maxLength={500}
          placeholder="Click here and use your Wispr Flow shortcut or type a test sentence…"
          value={draft}
          onChange={event => {
            setDraft(event.target.value)
            setStatus('')
          }}
        />
        <div className="actions">
          <button
            className="button primary"
            type="button"
            onClick={() =>
              setStatus(
                draft.trim()
                  ? 'Check the wording of your transcript above.'
                  : 'The field is empty. Dictate or type a sentence.',
              )
            }
          >
            <Check size={17} /> Check text
          </button>
          <button
            className="button secondary"
            type="button"
            disabled={!draft}
            onClick={() => {
              setDraft('')
              setStatus('')
            }}
          >
            Clear
          </button>
        </div>
        {status && (
          <p className="notice success" role="status">
            {status}
          </p>
        )}
      </section>
    </div>
  )
}
