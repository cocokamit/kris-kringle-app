import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api, type MeData, type Wishlist } from '../lib/api'
import { appLink, formatParty, useLoad } from '../lib/util'
import { forget, remember } from '../lib/saved'
import { Countdown, ErrorNote, Loading, PaperError, SaveLinkNote, Shell, Tag } from '../components/ui'
import { cleanWishlist, WishlistEditor, WishlistView } from '../components/Wishlist'
import { Chat } from '../components/Chat'
import { EventHeader } from './parts'

export default function Me() {
  const { token = '' } = useParams()
  const [params] = useSearchParams()
  const isNew = params.get('new') === '1'
  const { data, error, loading, reload } = useLoad(() => api.me(token), [token])

  useEffect(() => {
    if (data) remember({ kind: 'player', token, eventId: data.event.id, eventName: data.event.name, name: data.me.name })
  }, [data, token])

  // Pick up new messages and wishlist edits while the page is open.
  useEffect(() => {
    if (!data?.match) return
    const t = setInterval(() => { if (document.visibilityState === 'visible') void reload(true) }, 20000)
    return () => clearInterval(t)
  }, [data?.match, reload])

  useEffect(() => {
    if (error && /was replaced/.test(error)) forget(token)
  }, [error, token])

  if (loading) return <Shell><Loading what="Opening your Kris Kringle" /></Shell>
  if (error || !data) return <Shell><ErrorNote>{error}</ErrorNote></Shell>

  const { event: ev, me, match } = data

  return (
    <Shell>
      {isNew && <SaveLinkNote url={appLink(`/me/${token}`)} who="player" />}
      <EventHeader ev={ev} showPeople={!match} />

      {match ? <Matched data={data} token={token} reload={reload} /> : (
        <section className="mb-8 rounded-2xl bg-night-2 p-5">
          <NameEditor token={token} name={me.name} onSaved={() => reload(true)} />
          <p className="mt-2 text-paper/85">
            Waiting for the organizer to draw names. Come back to this link after the draw to see your codename and who you’re shopping for.
          </p>
        </section>
      )}

      <EditWishlist token={token} initial={me.wishlist} myName={me.name}
        locked={ev.revealed || new Date(ev.party_at) <= new Date(ev.now)} drawn={!!match} onSaved={() => reload(true)} />
      <p className="mt-8 text-paper/80">
        Not sure what to do next? <Link to="/guide" className="text-gold underline font-semibold">Read how to play</Link>.
      </p>
    </Shell>
  )
}

/** Shows "Hi Anna, you're in" with a way to fix the name, before the draw only. */
function NameEditor({ token, name, onSaved }: { token: string; name: string; onSaved: () => void }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (value.trim() === name) { setEditing(false); return }
    setBusy(true)
    setError(null)
    try {
      await api.updateName(token, value)
      setEditing(false)
      setSaved(true)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-2xl font-extrabold">Hi {name}, you’re in</h2>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => { setValue(name); setSaved(false); setError(null); setEditing(true) }}>
          Change name
        </button>
        {saved && <span className="text-gold-soft font-semibold text-sm w-full" role="status">Name saved</span>}
      </div>
    )
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <label className="field-label" htmlFor="me-name">Your name</label>
      <input id="me-name" className="field" required maxLength={40} autoComplete="given-name" autoFocus
        value={value} onChange={(e) => setValue(e.target.value)} />
      <p className="text-sm text-paper/70">You can change it until the names are drawn. Only the organizer sees names.</p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex gap-2">
        <button className="btn btn-gold btn-small" disabled={busy || !value.trim()}>{busy ? 'Saving…' : 'Save name'}</button>
        <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </form>
  )
}

function Matched({ data, token, reload }: { data: MeData; token: string; reload: (quiet?: boolean) => Promise<void> }) {
  const { event: ev } = data
  const m = data.match!
  const [showMine, setShowMine] = useState(false)

  return (
    <div className="space-y-8 mb-10">
      <section aria-labelledby="buying-h">
        <h2 id="buying-h" className="text-2xl font-extrabold mb-4">You’re shopping for</h2>
        <Tag label="To:" value={m.recipient_codename} tone="gold" size="xl" />
        {m.recipient_name && (
          <p className="mt-3 text-gold font-bold text-lg">The party has started: {m.recipient_codename} is {m.recipient_name}!</p>
        )}
        <div className="paper p-5 mt-5">
          <h3 className="text-xl font-extrabold mb-3">Their wishlist</h3>
          <WishlistView wishlist={m.recipient_wishlist} />
        </div>
        <div className="mt-5 rounded-2xl bg-night-2 p-5 text-paper/90">
          <h3 className="text-lg font-bold text-paper">Wrapping your gift</h3>
          <p className="mt-1">
            Write <span className="hand text-2xl text-gold">To: {m.recipient_codename}</span> on the tag.
            Leave your own name off.{ev.budget ? ` Budget: ${ev.budget}.` : ''}
          </p>
        </div>
      </section>

      <section aria-labelledby="mine-h">
        <h2 id="mine-h" className="text-2xl font-extrabold">Your secret codename</h2>
        <p className="text-paper/80 mt-1 mb-4">At the party, find the gift with this codename on it. Keep it to yourself until then.</p>
        {showMine ? (
          <button type="button" className="block w-full text-left" onClick={() => setShowMine(false)} aria-label="Hide my codename">
            <Tag label="This is you:" value={m.my_codename} tone="berry" size="lg" />
          </button>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setShowMine(true)}>Show my codename</button>
        )}
        {m.santa_name && <p className="mt-3 text-gold font-bold text-lg">Your Kris Kringle was {m.santa_name}!</p>}
      </section>

      {!ev.revealed ? (
        <section className="rounded-2xl bg-night-2 p-5" aria-label="Time until the party">
          <p className="text-paper/80">The reveal opens {formatParty(ev.party_at)}</p>
          <Countdown to={ev.party_at} serverNow={ev.now} className="mt-3 text-gold" />
        </section>
      ) : (
        <Link to={`/reveal/${ev.id}`} className="btn btn-gold">Open the reveal</Link>
      )}

      <div className="grid gap-5">
        <Chat
          title={`Ask ${m.recipient_codename}`}
          hint="Not sure about a size or color? Ask here. They won’t see who’s asking."
          messages={m.to_recipient} theirLabel={m.recipient_codename}
          emptyText="No messages yet."
          onSend={async (b) => { await api.sendMessage(token, 'recipient', b); await reload(true) }}
        />
        <Chat
          title="Your Kris Kringle"
          hint="Whoever is shopping for you can ask you questions here. You won’t see who they are, and they won’t see your name."
          messages={m.from_santa} theirLabel="Your Kris Kringle"
          emptyText="Your Kris Kringle hasn’t asked anything yet."
          onSend={async (b) => { await api.sendMessage(token, 'santa', b); await reload(true) }}
        />
      </div>
    </div>
  )
}

/** Editable copy of a saved wishlist, with at least three rows to type into. */
function toDraft(w: Wishlist): Wishlist {
  const items = w.items.map((i) => ({ ...i }))
  while (items.length < 3) items.push({ text: '', link: '' })
  return { items, notes: w.notes }
}

function EditWishlist({
  token, initial, myName, locked, drawn, onSaved,
}: { token: string; initial: Wishlist; myName: string; locked: boolean; drawn: boolean; onSaved: () => void }) {
  const isEmpty = initial.items.length === 0 && !initial.notes
  const [open, setOpen] = useState(isEmpty && !locked)
  const [wish, setWish] = useState<Wishlist>(() => toDraft(initial))
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      await api.updateWishlist(token, cleanWishlist(wish))
      setSaved(true)
      setOpen(false)
      onSaved()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function startEditing() {
    setWish(toDraft(initial))
    setSaved(false)
    setError(null)
    setOpen(true)
  }

  return (
    <section className="paper p-5" aria-labelledby="my-wish-h">
      <div className="flex items-center justify-between gap-3">
        <h2 id="my-wish-h" className="text-2xl font-extrabold">My wishlist</h2>
        {!locked && !open && (
          <button type="button" className="btn btn-ghost btn-small text-ink" onClick={startEditing}>Edit</button>
        )}
      </div>
      <p className="text-ink-soft text-sm mt-1">
        {locked
          ? 'The party has started, so wishlists can’t be changed anymore.'
          : drawn
            ? 'This is what your Kris Kringle sees, without your name. Changes show up for them right away.'
            : 'After the draw, your Kris Kringle sees this, without your name. You can change it until the party.'}
      </p>

      {open ? (
        <div className="mt-4 space-y-4">
          <WishlistEditor value={wish} onChange={setWish} myName={myName} />
          {error && <PaperError>{error}</PaperError>}
          <div className="flex items-center gap-3">
            <button type="button" className="btn btn-berry" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save wishlist'}</button>
            {!isEmpty && (
              <button type="button" className="btn btn-ghost text-ink" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <WishlistView wishlist={initial} emptyText="You haven’t added any wishes yet. Tap Edit to add some." />
          {saved && <p className="text-pine font-semibold mt-3" role="status">Wishlist saved</p>}
        </div>
      )}
    </section>
  )
}
