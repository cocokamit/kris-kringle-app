import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, type EventInfo } from '../lib/api'
import { useLoad } from '../lib/util'
import { loadSaved, remember } from '../lib/saved'
import { ErrorNote, Loading, PaperError, Shell } from '../components/ui'

// "I lost my private link": ask the organizer for a new one.
// The new link is made on this phone and only ever stored here, so the
// organizer approves it without seeing it.

type Pending = { eventId: string; token: string; code: string; name: string; at: string }
const KEY = 'kk.linkreq.v1'

function loadPending(eventId: string): Pending | null {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Pending[]
    return (Array.isArray(list) ? list : []).find((p) => p.eventId === eventId) ?? null
  } catch {
    return null
  }
}

function savePending(p: Pending | null, eventId: string) {
  try {
    const list = (JSON.parse(localStorage.getItem(KEY) ?? '[]') as Pending[]).filter((x) => x.eventId !== eventId)
    if (p) list.push(p)
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // Private browsing: keep this page open until it is approved.
  }
}

export default function Lost() {
  const { eventId = '' } = useParams()
  const { data: ev, error, loading } = useLoad(() => api.event(eventId), [eventId])
  const [pending, setPending] = useState<Pending | null>(() => loadPending(eventId))

  if (loading) return <Shell><Loading /></Shell>
  if (error || !ev) return <Shell><ErrorNote>{error}</ErrorNote></Shell>

  const onThisPhone = loadSaved().filter((s) => s.kind === 'player' && s.eventId === eventId)

  return (
    <Shell>
      <p className="text-gold font-semibold text-lg">{ev.name}</p>
      <h1 className="text-4xl font-extrabold mt-1">Lost your private link?</h1>

      {pending ? (
        <Waiting ev={ev} pending={pending} onClosed={() => { savePending(null, eventId); setPending(null) }} />
      ) : (
        <>
          {onThisPhone.length > 0 && (
            <section className="paper p-5 mt-6" aria-labelledby="found-h">
              <h2 id="found-h" className="text-2xl font-extrabold">This phone has it</h2>
              <ul className="mt-3 space-y-2">
                {onThisPhone.map((s) => (
                  <li key={s.token}>
                    <Link to={`/me/${s.token}`} className="btn btn-berry w-full text-lg">
                      Open {s.name ? `${s.name}’s` : 'my'} private page
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="text-ink-soft mt-3">If that doesn’t work, ask for a new link below.</p>
            </section>
          )}
          <Ask ev={ev} onAsked={(p) => { savePending(p, eventId); setPending(p) }} />
        </>
      )}
    </Shell>
  )
}

function Ask({ ev, onAsked }: { ev: EventInfo; onAsked: (p: Pending) => void }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function ask(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const r = await api.requestLink(ev.id, name)
      onAsked({ eventId: ev.id, token: r.request_token, code: r.code, name: name.trim(), at: new Date().toISOString() })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={ask} className="paper p-5 mt-6 space-y-4">
      <h2 className="text-2xl font-extrabold">Get a new link</h2>
      <ol className="list-decimal pl-6 space-y-1 text-[1.1rem] text-ink">
        <li>Type your name.</li>
        <li>Tell the organizer the code you get.</li>
        <li>Wait here. Your page opens by itself.</li>
      </ol>
      <div>
        <label className="field-label" htmlFor="l-name">Your name (as you joined)</label>
        <input id="l-name" className="field text-lg" required maxLength={40} autoComplete="given-name"
          value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      {error && <PaperError>{error}</PaperError>}
      <button className="btn btn-berry w-full text-lg" disabled={busy}>{busy ? 'Asking…' : 'Ask for a new link'}</button>
      <p className="text-sm text-ink-soft">Your old link will stop working. Your match, wishlist and messages stay the same.</p>
    </form>
  )
}

function Waiting({ ev, pending, onClosed }: { ev: EventInfo; pending: Pending; onClosed: () => void }) {
  const nav = useNavigate()
  const [closed, setClosed] = useState(false)
  const [netError, setNetError] = useState<string | null>(null)

  useEffect(() => {
    let stop = false
    async function check() {
      try {
        const s = await api.linkRequestStatus(pending.token)
        setNetError(null)
        if (stop) return
        if (s.status === 'approved') {
          remember({ kind: 'player', token: pending.token, eventId: ev.id, eventName: ev.name, name: pending.name })
          savePending(null, ev.id)
          nav(`/me/${pending.token}?new=1`, { replace: true })
          stop = true
        } else if (s.status === 'closed') {
          setClosed(true)
          stop = true
        }
      } catch (e) {
        setNetError((e as Error).message)
      }
    }
    void check()
    const t = setInterval(() => { if (!stop && document.visibilityState === 'visible') void check() }, 4000)
    const onShow = () => { if (!stop && document.visibilityState === 'visible') void check() }
    document.addEventListener('visibilitychange', onShow)
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', onShow) }
  }, [pending, ev, nav])

  if (closed) {
    return (
      <section className="paper p-5 mt-6" aria-live="polite">
        <h2 className="text-2xl font-extrabold">Not approved</h2>
        <p className="mt-2 text-[1.1rem] text-ink-soft">The organizer said no, or a day has passed. You can ask again.</p>
        <button type="button" className="btn btn-berry w-full text-lg mt-4" onClick={onClosed}>Ask again</button>
      </section>
    )
  }

  return (
    <section className="paper p-5 mt-6 text-center" aria-live="polite">
      <p className="text-[1.15rem] text-ink">Tell the organizer this code:</p>
      <p className="text-6xl font-extrabold tracking-[0.2em] tabular-nums text-berry my-3" aria-label={`Code ${pending.code.split('').join(' ')}`}>
        {pending.code}
      </p>
      <p className="text-[1.1rem] text-ink-soft">
        Keep this page open. When the organizer says yes, your private page opens by itself.
      </p>
      <p className="mt-4 text-ink-soft animate-pulse">Waiting for the organizer…</p>
      {netError && <div className="mt-3"><PaperError>{netError}</PaperError></div>}
      <button type="button" className="mt-6 text-sm text-ink-soft underline"
        onClick={() => { if (confirm('Cancel this request?')) onClosed() }}>
        Cancel request
      </button>
    </section>
  )
}
