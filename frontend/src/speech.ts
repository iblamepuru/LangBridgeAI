import { useEffect, useRef, useState } from 'react'
import { languages, type Language } from './types'

export function useSpeech() {
  const synth = window.speechSynthesis
  const active = useRef<SpeechSynthesisUtterance | null>(null)
  const current = useRef<{ text: string; language: Language } | null>(null)
  const [state, setState] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [status, setStatus] = useState('')
  const [rate, setRate] = useState(1)
  const [auto, setAuto] = useState(true)

  useEffect(() => () => { active.current = null; synth?.cancel() }, [synth])

  function stop() {
    active.current = null
    synth?.cancel()
    setState('idle')
    setStatus('')
  }
  function play(text: string, language: Language) {
    current.current = { text, language }
    const locale = languages.find(item => item.id === language)!.locale.toLowerCase()
    const matches = synth?.getVoices().filter(voice => voice.lang.toLowerCase().startsWith(language)) || []
    const voice = matches.find(candidate => candidate.localService && candidate.lang.toLowerCase() === locale)
      || matches.find(candidate => candidate.localService)
      || matches.find(candidate => candidate.lang.toLowerCase() === locale) || matches[0]
    stop()
    if (!voice) {
      setStatus('No audio voice for this language is available in this browser. You can read the written explanation.')
      return
    }
    try {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.voice = voice
      utterance.lang = voice.lang
      utterance.rate = rate
      active.current = utterance
      setState('playing')
      const finish = (message: string) => {
        if (active.current !== utterance) return
        active.current = null
        setState('idle')
        setStatus(message)
      }
      utterance.onend = () => finish('')
      utterance.onerror = () => finish('Audio could not play. Try Replay or use the written explanation.')
      synth.speak(utterance)
    } catch {
      stop()
      setStatus('Audio could not play. Try Replay or use the written explanation.')
    }
  }
  function toggle() {
    if (state === 'paused') { synth?.resume(); setState('playing') }
    else if (state === 'playing') { synth?.pause(); setState('paused') }
  }
  function replay() { if (current.current) play(current.current.text, current.current.language) }

  return { play, replay, stop, toggle, rate, setRate, auto, setAuto, state, status, canReplay: current.current !== null }
}
