export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export async function api<T>(path: string, method = 'GET', payload?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch('/api/' + path, {
      method, signal: AbortSignal.timeout(15_000),
      ...(payload === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }),
    })
  } catch {
    throw new ApiError(0, 'LangBridge could not be reached. Your draft is saved on this device. Retry when the connection returns.')
  }
  if (response.status === 204) return undefined as T
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(response.status, result.detail || 'The service is temporarily unavailable.')
  return result as T
}

const storagePrefix = 'langbridge-hackathon:'
export function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(storagePrefix + key) || 'null') ?? fallback }
  catch { return fallback }
}
export function keep(key: string, item: unknown) {
  try {
    if (item === null) localStorage.removeItem(storagePrefix + key)
    else localStorage.setItem(storagePrefix + key, JSON.stringify(item))
  } catch { /* Browsers may disable local storage. The current form still works. */ }
}

export function requestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-')
}
