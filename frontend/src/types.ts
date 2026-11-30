export const languages = [
  { id:'en', name:'English', locale:'en-IN' },
  { id:'ta', name:'தமிழ் · Tamil', locale:'ta-IN' },
  { id:'hi', name:'हिन्दी · Hindi', locale:'hi-IN' },
] as const

export type Language = typeof languages[number]['id']
export type Stage = 'learn' | 'concept' | 'english'
export type Topic = {
  id: string; title: string; source: string; terms: string[]; model: string; revision: string
  rubric: {concept: string; weight: number}[]
}
export type Concept = {
  score: number; evidence: {concept: string; weight: number; quote: string | null}[]
  understood: string[]; missing: string[]; misconceptions: string[]; revision: string
}
export type English = { score: number; dimensions: Record<string, boolean>; feedback: string }
export type Reply = {
  kind: 'explanation' | 'question' | 'assessment' | 'clarification' | 'limited' | 'command'
  message: string; language: Language; topic_id: string; next_stage: Stage
  follow_up: string | null; model: string | null; terms: string[]
  concept: Concept | null; english: English | null; suggestion: string | null
  command: 'progress' | 'slow' | null
}
export type Turn = { id: string; transcript: string; reply: Reply }
export type Progress = {
  sessions: number; completed: number
  topics: {topic_id: string; latest_concept: number | null; latest_english: number | null}[]
  recent: {id: number; at: string; topic_id: string; kind: Reply['kind']; concept: number | null; english: number | null}[]
  misconceptions: string[]; revision: {topic_id: string; guidance: string}[]
}
