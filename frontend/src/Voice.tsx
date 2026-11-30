import { AudioLines, Check, ExternalLink, Globe2, Keyboard, Smartphone } from 'lucide-react'
import { useState } from 'react'

const platforms = {
  Windows:'Focus the transcript field. Hold your configured Wispr Flow Push to Talk shortcut, typically Ctrl + Windows, then release to insert text.',
  Mac:'Focus the transcript field. Hold your configured shortcut, typically Fn on Apple keyboards or Ctrl + Option on keyboards without Apple Fn, then release.',
  iPhone:'Enable the Flow keyboard with the requested permissions. Focus a text field, switch to the Flow keyboard, then use its microphone and checkmark.',
  Android:'Finish Wispr Flow setup and grant the requested permissions. Focus a field with the keyboard visible, then use the Flow Bubble and tap Done.',
}

export function Voice() {
  const [platform,setPlatform] = useState<keyof typeof platforms>('Windows')
  const [draft,setDraft] = useState('')
  const [status,setStatus] = useState('')
  return <div className="wrap screen">
    <div className="page-title"><div><span className="eyebrow">DICTATION AND AUDIO</span><h1>Voice Setup</h1><p>Practise dictating into an editable field before you start a lesson.</p></div></div>
    <div className="tools-grid">
      <section className="card tool-panel"><span className="feature"><AudioLines size={24}/></span><h2>Set up Wispr Flow</h2><p>Install Wispr Flow and finish setup separately. It inserts text into the focused field in LangBridge.</p>
        <a className="button primary" href="https://wisprflow.ai/" target="_blank" rel="noreferrer">Get Wispr Flow <ExternalLink size={16}/></a>
        <div className="stage-row" role="group" aria-label="Platform">{Object.keys(platforms).map(item =>
          <button key={item} type="button" aria-pressed={platform === item} onClick={() => setPlatform(item as keyof typeof platforms)}>{item}</button>)}</div>
        <p className="callout">{platform === 'iPhone' || platform === 'Android' ? <Smartphone size={19}/> : <Keyboard size={19}/>} {platforms[platform]}</p>
        <a className="quiet" href="https://docs.wisprflow.ai/articles/6409258247-starting-your-first-dictation" target="_blank" rel="noreferrer">Official dictation instructions</a>
      </section>
      <section className="card tool-panel"><span className="feature hue-1"><Globe2 size={24}/></span><h2>Languages and corrections</h2>
        <p>Choose recognition languages in Wispr Flow. Select Tamil explicitly for Tamil dictation and Hinglish for mixed Hindi–English. Choose your explanation language separately in LangBridge.</p>
        <p>Review the result before confirming. For a misheard word, edit the text or dictate a shorter sentence. You can also type or paste a response.</p>
        <a className="quiet" href="https://docs.wisprflow.ai/articles/3191899797" target="_blank" rel="noreferrer">Official language settings</a>
      </section>
    </div>
    <section className="card tool-panel test-voice"><h2>Test your transcript</h2><p>Try this sentence. “The two forces act on different objects.” The test field stays on this page.</p>
      <label htmlFor="test-transcript">Dictation test</label><textarea id="test-transcript" rows={3} maxLength={500} value={draft} onChange={event => {setDraft(event.target.value);setStatus('')}}/>
      <div className="actions"><button className="button primary" type="button" onClick={() => setStatus(draft.trim() ? 'Check the wording of your transcript above.' : 'The field is empty. Dictate or type a sentence.')}><Check size={17}/> Check text</button>
        <button className="button secondary" type="button" disabled={!draft} onClick={() => {setDraft('');setStatus('')}}>Clear</button></div>
      {status && <p className="notice success" role="status">{status}</p>}
    </section>
  </div>
}
