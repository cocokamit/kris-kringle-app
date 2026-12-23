import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { formatParty, useLoad } from '../lib/util'
import { remember } from '../lib/saved'
import { ErrorNote, Loading, PaperError, Shell } from '../components/ui'
import { cleanWishlist, emptyWishlist, WishlistEditor } from '../components/Wishlist'
import { EventHeader } from './parts'

export default function Join() {
  const { eventId = '' } = useParams()
  const nav = useNavigate()
  const { data: ev, error: loadError, loading } = useLoad(() => api.event(eventId), [eventId])
  const [name, setName] = useState('')
  const [wish, setWish] = useState(emptyWishlist)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function join(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const w = cleanWishlist(wish)
    if (w.items.length === 0 && !w.notes && !confirm('Your wishlist is empty. Join anyway? You can add wishes later.')) return
    setBusy(true)
    try {
      const r = await api.join(eventId, name, w)
      remember({ kind: 'player', token: r.token, eventId, eventName: ev?.name ?? '', name: name.trim() })
      nav(`/me/${r.token}?new=1`)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  if (loading) return <Shell><Loading /></Shell>
  if (loadError || !ev) return <Shell><ErrorNote>{loadError}</ErrorNote></Shell>

  return (
    <Shell>
      <EventHeader ev={ev} />
      <p className="-mt-4 mb-6 text-paper/80">
        First time? <Link to="/guide" className="text-gold underline font-semibold">Read how to play</Link> (2 minutes).
      </p>

      {ev.status !== 'open' ? (
        <div className="paper p-6">
          <h2 className="text-2xl font-extrabold">Names have been drawn</h2>
          <p className="text-ink-soft mt-2">
            This group is closed to new people. If you already joined, open your private link. If you need to join, ask the organizer.
          </p>
          <Link to={`/lost/${ev.id}`} className="btn btn-berry w-full mt-5 text-lg">I lost my private link</Link>
        </div>
      ) : (
        <form onSubmit={join} className="paper p-6 space-y-5">
          <div>
            <h2 className="text-3xl font-extrabold">Join</h2>
            <p className="text-ink-soft mt-1">Party: {formatParty(ev.party_at)}</p>
          </div>
          <div>
            <label className="field-label" htmlFor="j-name">Your name</label>
            <input
              id="j-name" className="field" required maxLength={40} autoComplete="given-name"
              placeholder="The name your group knows you by" value={name} onChange={(e) => setName(e.target.value)}
            />
            <p className="text-sm text-ink-soft mt-1">Only the organizer sees names, to know who has joined. Your giver never sees yours.</p>
          </div>
          <WishlistEditor value={wish} onChange={setWish} myName={name} />
          {error && <PaperError>{error}</PaperError>}
          <button className="btn btn-berry w-full" disabled={busy}>{busy ? 'Joining…' : 'Join and save my wishlist'}</button>
        </form>
      )}
      {ev.status === 'open' && (
        <p className="mt-6 text-paper/85 text-lg">
          Already joined but lost your link? <Link to={`/lost/${ev.id}`} className="text-gold underline font-semibold">I lost my private link</Link>
        </p>
      )}
    </Shell>
  )
}
