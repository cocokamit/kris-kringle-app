import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { fromLocalInput } from '../lib/util'
import { forget, loadSaved, remember } from '../lib/saved'
import { PaperError, Shell, Tag } from '../components/ui'

const STEPS: [string, string][] = [
  ['Share one invite link', 'Post it in your group chat. Everyone joins with their name and a wishlist.'],
  ['Draw names', 'When everyone is in, the organizer presses Draw. Each person gets a secret codename.'],
  ['Buy for a codename', 'You see your person’s codename and wishlist, never their name. Write the codename on the gift tag.'],
  ['Reveal at the party', 'At party time the reveal unlocks: every codename turns back into a name, along with who gave to whom.'],
]

export default function Home() {
  const nav = useNavigate()
  const [saved, setSaved] = useState(loadSaved)
  const [name, setName] = useState('')
  const [partyAt, setPartyAt] = useState('')
  const [budget, setBudget] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function create(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!partyAt) return setError('Pick the party date and time.')
    setBusy(true)
    try {
      const r = await api.createEvent({ name, partyAt: fromLocalInput(partyAt), budget, message })
      remember({ kind: 'admin', token: r.admin_token, eventId: r.event_id, eventName: name.trim() })
      nav(`/admin/${r.admin_token}?new=1`)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Shell>
      <section className="pt-4 pb-10">
        <h1 className="text-[2.6rem] sm:text-6xl font-extrabold">
          Kris Kringle with no names until the party
        </h1>
        <p className="mt-5 text-lg text-paper/85 max-w-[34rem]">
          Everyone gets a secret codename. You shop for a codename and its wishlist, not a person.
          Nobody finds out who’s who until the party.
        </p>

        <div className="relative mt-10 ml-2 max-w-[19rem] sm:max-w-sm" aria-label="Example gift tag: To Jolly Snowman">
          <svg className="absolute -left-10 top-1/2 -translate-y-1/2 w-14 h-24" viewBox="0 0 56 96" aria-hidden="true">
            <path d="M2 2 C 30 30, 10 60, 46 48" fill="none" stroke="var(--color-gold)" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <div className="swing">
            <Tag label="To:" value="Jolly Snowman" size="xl" tone="gold" />
          </div>
        </div>

        <a href="#start" className="btn btn-gold mt-10" onClick={(e) => { e.preventDefault(); document.getElementById('start')?.scrollIntoView({ behavior: 'smooth' }); document.getElementById('g-name')?.focus({ preventScroll: true }) }}>
          Start a group
        </a>
      </section>

      {saved.length > 0 && (
        <section className="pb-10" aria-labelledby="saved-h">
          <h2 id="saved-h" className="text-2xl font-extrabold mb-3">On this device</h2>
          <ul className="space-y-2">
            {saved.map((s) => (
              <li key={s.token} className="flex items-center gap-3 rounded-xl bg-night-2 px-4 py-3">
                <Link to={s.kind === 'admin' ? `/admin/${s.token}` : `/me/${s.token}`} className="flex-1 text-paper no-underline">
                  <span className="font-bold">{s.eventName || 'Kris Kringle'}</span>
                  <span className="block text-sm text-paper/70">
                    {s.kind === 'admin' ? 'Organizer page' : `Your match${s.name ? ` as ${s.name}` : ''}`}
                  </span>
                </Link>
                <button
                  type="button" className="text-paper/60 hover:text-paper text-sm underline"
                  onClick={() => { if (confirm('Remove this from this device? Make sure you have the link saved somewhere else.')) { forget(s.token); setSaved(loadSaved()) } }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="pb-12" aria-labelledby="how-h">
        <h2 id="how-h" className="text-2xl font-extrabold mb-5">How it works</h2>
        <ol className="space-y-5">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="grid grid-cols-[2.4rem_1fr] gap-3">
              <span className="hand text-4xl text-gold leading-none" aria-hidden="true">{i + 1}</span>
              <div>
                <h3 className="text-lg font-bold">{t}</h3>
                <p className="text-paper/80">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-paper/80">
          Joining a group? <Link to="/guide" className="text-gold underline font-semibold">Read the step-by-step player guide</Link>.
        </p>
      </section>

      <section id="start" className="paper p-6 scroll-mt-6" aria-labelledby="start-h">
        <h2 id="start-h" className="text-3xl font-extrabold">Start a group</h2>
        <p className="text-ink-soft mt-1">You’ll get an organizer link and an invite link to share. Playing too? Join with the invite link like everyone else.</p>
        <form onSubmit={create} className="mt-5 space-y-4">
          <div>
            <label className="field-label" htmlFor="g-name">Group name</label>
            <input id="g-name" className="field" required maxLength={80} placeholder="Santos Family Christmas" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="g-date">Party date and time</label>
            <input id="g-date" type="datetime-local" className="field" required value={partyAt} onChange={(e) => setPartyAt(e.target.value)} />
            <p className="text-sm text-ink-soft mt-1">Names are revealed at this exact time.</p>
          </div>
          <div>
            <label className="field-label" htmlFor="g-budget">Budget <span className="font-normal text-ink-soft">(optional)</span></label>
            <input id="g-budget" className="field" maxLength={40} placeholder="₱500" value={budget} onChange={(e) => setBudget(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="g-msg">Note for everyone <span className="font-normal text-ink-soft">(optional)</span></label>
            <textarea id="g-msg" className="field min-h-20" maxLength={500} placeholder="Party at Tita Baby’s house. Bring a dish!" value={message} onChange={(e) => setMessage(e.target.value)} />
          </div>
          {error && <PaperError>{error}</PaperError>}
          <button className="btn btn-berry w-full" disabled={busy}>{busy ? 'Creating…' : 'Create group'}</button>
        </form>
      </section>
    </Shell>
  )
}
