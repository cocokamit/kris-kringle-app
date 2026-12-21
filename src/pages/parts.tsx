import type { EventInfo } from '../lib/api'
import { formatParty } from '../lib/util'

/** Works with both the current server reply (a count) and the older one (a list of names). */
export function participantCount(ev: EventInfo): number {
  const legacy = (ev as unknown as { participants?: unknown[] }).participants
  return ev.participant_count ?? (Array.isArray(legacy) ? legacy.length : 0)
}

function joinedText(n: number): string {
  if (n === 0) return 'Nobody has joined yet. Be the first!'
  return n === 1 ? '1 person has joined so far.' : `${n} people have joined so far.`
}

export function EventHeader({ ev, showPeople = true }: { ev: EventInfo; showPeople?: boolean }) {
  return (
    <section className="mb-8">
      <h1 className="text-4xl sm:text-5xl font-extrabold">{ev.name}</h1>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-paper/90">
        <dt className="text-paper/60">Party</dt>
        <dd>{formatParty(ev.party_at)}</dd>
        {ev.budget && (
          <>
            <dt className="text-paper/60">Budget</dt>
            <dd>{ev.budget}</dd>
          </>
        )}
      </dl>
      {ev.message && <p className="mt-4 whitespace-pre-line border-l-4 border-gold pl-4 text-paper/90">{ev.message}</p>}
      {showPeople && (
        <p className="mt-4 text-paper/75 text-[0.95rem]">
          {joinedText(participantCount(ev))}
        </p>
      )}
    </section>
  )
}
