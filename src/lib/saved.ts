// Links this device has used, so people can find their way back.
// Only stored in this browser's localStorage.

export type Saved = {
  kind: 'admin' | 'player'
  token: string
  eventId: string
  eventName: string
  name?: string
  savedAt: string
}

const KEY = 'kk.saved.v1'

export function loadSaved(): Saved[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export function remember(entry: Omit<Saved, 'savedAt'>) {
  const list = loadSaved().filter((s) => s.token !== entry.token)
  list.unshift({ ...entry, savedAt: new Date().toISOString() })
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 30)))
  } catch {
    // Private browsing or storage full: the link itself still works.
  }
}

export function forget(token: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadSaved().filter((s) => s.token !== token)))
  } catch {
    // ignore
  }
}
