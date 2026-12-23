import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api, type AdminData, type LinkRequest } from '../lib/api'
import { appLink, fromLocalInput, toLocalInput, useLoad } from '../lib/util'
import { remember } from '../lib/saved'
import { CopyField, ErrorNote, Loading, PaperError, SaveLinkNote, ShareButton, Shell } from '../components/ui'
import { EventHeader } from './parts'

export default function Admin() {
  const { token = '' } = useParams()
  const [params] = useSearchParams()
  const isNew = params.get('new') === '1'
  const { data, error, loading, reload } = useLoad(() => api.admin(token), [token])
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (data) remember({ kind: 'admin', token, eventId: data.id, eventName: data.name })
  }, [data, token])

  // Keep the list fresh while people are joining.
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') void reload(true) }, 15000)
    return () => clearInterval(t)
  }, [reload])

  if (loading) return <Shell><Loading /></Shell>
  if (error || !data) return <Shell><ErrorNote>{error}</ErrorNote></Shell>

  const inviteUrl = appLink(`/join/${data.id}`)
  const revealUrl = appLink(`/reveal/${data.id}`)
  const missing = data.people.filter((p) => !p.has_wishlist)

  async function act(fn: () => Promise<unknown>) {
    setBusy(true)
    setActionError(null)
    try {
      await fn()
      await reload(true)
    } catch (e) {
      setActionError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function draw() {
    const warn = missing.length ? `\n\n${missing.length} ${missing.length === 1 ? 'person has' : 'people have'} no wishlist yet. They can still add one after the draw.` : ''
    if (confirm(`Draw names for ${data!.people.length} people? Nobody can join after this.${warn}`)) void act(() => api.draw(token))
  }

  return (
    <Shell>
      {isNew && <SaveLinkNote url={appLink(`/admin/${token}`)} who="organizer" />}
      <p className="text-gold font-semibold mb-2">Organizer page</p>
      <EventHeader ev={data} showPeople={false} />

      {actionError && <div className="mb-6"><ErrorNote>{actionError}</ErrorNote></div>}

      {(data.link_requests ?? []).length > 0 && (
        <LinkRequests token={token} data={data} busy={busy} act={act} />
      )}

      {data.status === 'open' ? (
        <section className="paper p-5 mb-6" aria-labelledby="invite-h">
          <h2 id="invite-h" className="text-2xl font-extrabold">Invite people</h2>
          <p className="text-ink-soft mt-1">Send this link to your group. Everyone, including you if you’re playing, joins with it.</p>
          <div className="mt-4"><CopyField value={inviteUrl} label="Invite link" /></div>
          <div className="mt-4"><CopyField value={appLink('/guide')} label="Player guide (English, Taglish, Tagalog, Bisaya)" /></div>
          <div className="mt-3 flex flex-wrap gap-2">
            <ShareButton title={data.name} text={`Join our Kris Kringle "${data.name}" and add your wishlist:`} url={inviteUrl} />
            <Link to={`/join/${data.id}`} className="btn btn-ghost btn-small text-ink">Join as a player</Link>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl bg-night-2 p-5 mb-6" aria-labelledby="drawn-h">
          <h2 id="drawn-h" className="text-2xl font-extrabold">Names are drawn</h2>
          <p className="mt-2 text-paper/85">
            Tell everyone to open their private link: the one they saved when they joined. Their codename and their person’s wishlist are waiting there.
          </p>
          <div className="mt-4">
            <CopyField dark label="Message for your group chat" value={`The names for "${data.name}" are drawn! 🎁 Open your private Kris Kringle link to see who you're shopping for.`} />
          </div>
          {data.can_undo_draw && (
            <button type="button" className="btn btn-ghost btn-small mt-4" disabled={busy}
              onClick={() => { if (confirm('Undo the draw? Nobody has opened their match yet, so this is safe. You can draw again afterwards.')) void act(() => api.undoDraw(token)) }}>
              Undo draw
            </button>
          )}
        </section>
      )}

      <section className="paper p-5 mb-6" aria-labelledby="people-h">
        <div className="flex items-baseline justify-between">
          <h2 id="people-h" className="text-2xl font-extrabold">People</h2>
          <span className="text-ink-soft">{data.people.length} joined</span>
        </div>
        <p className="text-sm text-ink-soft mt-1">
          You only see who joined and how far they are. Wishlists, codenames and matches stay hidden from you too.
        </p>
        {data.people.length === 0 ? (
          <p className="mt-4 text-ink-soft">Nobody yet. Share the invite link to get started.</p>
        ) : (
          <ul className="mt-4 divide-y divide-paper-2">
            {data.people.map((p) => (
              <li key={p.id} className="py-2.5 flex items-center gap-3">
                <span className="flex-1 font-semibold">
                  {p.name}
                  {!!p.links_replaced && <span className="ml-2 text-xs font-normal text-ink-soft">(got a new link)</span>}
                </span>
                {data.status === 'open' ? (
                  <span className={`text-sm ${p.has_wishlist ? 'text-pine' : 'text-ink-soft'}`}>
                    {p.has_wishlist ? '✓ Wishlist' : 'No wishlist yet'}
                  </span>
                ) : (
                  <span className={`text-sm ${p.viewed ? 'text-pine' : 'text-ink-soft'}`}>{p.viewed ? '✓ Opened match' : 'Not opened yet'}</span>
                )}
                {data.status === 'open' && (
                  <button type="button" className="text-sm text-ink-soft underline hover:text-berry" disabled={busy}
                    onClick={() => { if (confirm(`Remove ${p.name} from this group?`)) void act(() => api.remove(token, p.id)) }}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {data.status === 'open' && (
          <div className="mt-5 pt-5 border-t border-paper-2">
            <button type="button" className="btn btn-berry w-full" disabled={busy || data.people.length < 3} onClick={draw}>
              {busy ? 'Working…' : 'Draw names'}
            </button>
            <p className="text-sm text-ink-soft mt-2">
              {data.people.length < 3
                ? `You need at least 3 people. ${3 - data.people.length} more to go.`
                : 'Draw when everyone has joined. After the draw, nobody else can join.'}
            </p>
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-night-2 p-5 mb-6" aria-labelledby="reveal-h">
        <h2 id="reveal-h" className="text-2xl font-extrabold">Party day</h2>
        <p className="mt-2 text-paper/85">Open the reveal on a TV or laptop at the party. It stays locked until the party time, for everyone, you included.</p>
        <div className="mt-4"><CopyField dark value={revealUrl} label="Reveal link" /></div>
        <Link to={`/reveal/${data.id}`} className="btn btn-gold btn-small mt-3">Open reveal</Link>
      </section>

      <EditEvent token={token} data={data} onSaved={() => reload(true)} />
    </Shell>
  )
}

/** People who lost their private link and asked for a new one. */
function LinkRequests({ token, data, busy, act }: {
  token: string; data: AdminData; busy: boolean; act: (fn: () => Promise<unknown>) => Promise<void>
}) {
  const requests = data.link_requests ?? []
  return (
    <section className="paper p-5 mb-6 border-2 border-gold" aria-labelledby="req-h">
      <h2 id="req-h" className="text-2xl font-extrabold">Asking for a new link</h2>
      <p className="text-ink-soft mt-1">
        Someone lost their private link. Ask them for the code on their screen (by chat or call). Only say yes if it matches.
        You won’t see their new link: it opens on their phone.
      </p>
      <ul className="mt-4 space-y-4">
        {requests.map((r) => <RequestRow key={r.id} r={r} token={token} data={data} busy={busy} act={act} />)}
      </ul>
    </section>
  )
}

function RequestRow({ r, token, data, busy, act }: {
  r: LinkRequest; token: string; data: AdminData; busy: boolean; act: (fn: () => Promise<unknown>) => Promise<void>
}) {
  const [who, setWho] = useState(r.participant_id ?? '')
  const person = data.people.find((p) => p.id === who)
  const asked = new Date(r.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  function approve() {
    if (!person) return
    if (confirm(`Give ${person.name} a new link?\n\nOnly do this if ${person.name} told you the code ${r.code}. Their old link will stop working.`)) {
      void act(() => api.approveLink(token, r.id, person.id))
    }
  }

  return (
    <li className="rounded-xl bg-paper-2/60 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-lg"><strong>{r.typed_name}</strong> <span className="text-ink-soft text-sm">asked at {asked}</span></p>
        <p className="text-ink-soft">Code <span className="text-3xl font-extrabold tracking-widest text-berry tabular-nums">{r.code}</span></p>
      </div>
      <label className="field-label mt-3" htmlFor={`who-${r.id}`}>New link for</label>
      <select id={`who-${r.id}`} className="field" value={who} onChange={(e) => setWho(e.target.value)}>
        <option value="">{r.participant_id ? 'Choose a person…' : 'No exact name match. Choose a person…'}</option>
        {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <div className="mt-3 flex gap-2">
        <button type="button" className="btn btn-berry flex-1" disabled={busy || !person} onClick={approve}>Give new link</button>
        <button type="button" className="btn btn-ghost text-ink" disabled={busy}
          onClick={() => { if (confirm(`Say no to "${r.typed_name}"?`)) void act(() => api.rejectLink(token, r.id)) }}>
          Say no
        </button>
      </div>
    </li>
  )
}

function EditEvent({ token, data, onSaved }: { token: string; data: AdminData; onSaved: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(data.name)
  const [partyAt, setPartyAt] = useState(toLocalInput(data.party_at))
  const [budget, setBudget] = useState(data.budget)
  const [message, setMessage] = useState(data.message)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.updateEvent(token, { name, partyAt: fromLocalInput(partyAt), budget, message })
      setOpen(false)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="paper p-5" aria-labelledby="edit-h">
      <div className="flex items-center justify-between">
        <h2 id="edit-h" className="text-2xl font-extrabold">Group details</h2>
        <button type="button" className="btn btn-ghost btn-small text-ink" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Close' : 'Edit'}
        </button>
      </div>
      {open && (
        <form onSubmit={save} className="mt-4 space-y-4">
          <div>
            <label className="field-label" htmlFor="e-name">Group name</label>
            <input id="e-name" className="field" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="e-date">Party date and time</label>
            <input id="e-date" type="datetime-local" className="field" required value={partyAt} onChange={(e) => setPartyAt(e.target.value)} />
            {data.status === 'drawn' && <p className="text-sm text-ink-soft mt-1">After the draw the party can only move later, so nobody can open the reveal early.</p>}
          </div>
          <div>
            <label className="field-label" htmlFor="e-budget">Budget</label>
            <input id="e-budget" className="field" maxLength={40} value={budget} onChange={(e) => setBudget(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="e-msg">Note for everyone</label>
            <textarea id="e-msg" className="field min-h-20" maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} />
          </div>
          {error && <PaperError>{error}</PaperError>}
          <button className="btn btn-berry" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button>
        </form>
      )}
    </section>
  )
}
