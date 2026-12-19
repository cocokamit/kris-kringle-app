import { useCallback, useEffect, useRef, useState } from 'react'

/** Absolute link to a route inside this app (hash routing, works on any static host). */
export function appLink(path: string): string {
  const base = window.location.href.split('#')[0]
  return `${base}#${path}`
}

export function formatParty(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

/** Value for <input type="datetime-local"> in the viewer's own time zone. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fromLocalInput(v: string): string {
  return new Date(v).toISOString()
}

/** Countdown that follows the server's clock, not the device's. */
export function useCountdown(targetIso: string | undefined, serverNowIso: string | undefined) {
  const offset = useRef(0)
  useEffect(() => {
    if (serverNowIso) offset.current = new Date(serverNowIso).getTime() - Date.now()
  }, [serverNowIso])
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  if (!targetIso) return null
  const ms = Math.max(0, new Date(targetIso).getTime() - (now + offset.current))
  const s = Math.floor(ms / 1000)
  return { done: ms === 0, days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 }
}

/** Load data from an async function, with reload. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps)
  const reload = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    try {
      setData(await run())
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [run])
  useEffect(() => { void reload() }, [reload])
  return { data, error, loading, reload, setData }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** Finds participant names that appear in a wishlist, which could give the writer away. */
export function namesMentioned(text: string, names: string[]): string[] {
  const lower = text.toLowerCase()
  return names.filter((n) => {
    const first = n.trim().split(/\s+/)[0]
    if (first.length < 3) return false
    const re = new RegExp(`(^|[^\\p{L}])${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'iu')
    return re.test(lower)
  })
}
