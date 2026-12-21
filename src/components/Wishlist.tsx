import { useState } from 'react'
import type { Wishlist } from '../lib/api'
import { namesMentioned } from '../lib/util'

const MAX_ITEMS = 10

export function emptyWishlist(): Wishlist {
  return { items: [{ text: '', link: '' }, { text: '', link: '' }, { text: '', link: '' }], notes: '' }
}

export function cleanWishlist(w: Wishlist): Wishlist {
  return {
    items: w.items.map((i) => ({ text: i.text.trim(), link: i.link.trim() })).filter((i) => i.text),
    notes: w.notes.trim(),
  }
}

export function WishlistEditor({
  value, onChange, myName,
}: { value: Wishlist; onChange: (w: Wishlist) => void; myName: string }) {
  const [showTips, setShowTips] = useState(false)
  const setItem = (i: number, patch: Partial<Wishlist['items'][number]>) =>
    onChange({ ...value, items: value.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) })

  const allText = [...value.items.map((i) => i.text), value.notes].join('\n')
  const mentioned = namesMentioned(allText, [myName].filter(Boolean))

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-paper-2/70 px-4 py-3 text-[0.95rem] text-ink">
        <p>
          <strong>Your giver won’t know this is yours.</strong> Keep it that way: leave out anything only you would write.
        </p>
        <button type="button" className="underline mt-1 text-ink-soft" onClick={() => setShowTips((s) => !s)} aria-expanded={showTips}>
          {showTips ? 'Hide examples' : 'Show examples'}
        </button>
        {showTips && (
          <ul className="mt-2 list-disc pl-5 space-y-1 text-ink-soft">
            <li>“A book by Murakami” works. “Book for my trip to Osaka in March” gives you away.</li>
            <li>Skip names: yours, other people in the group, pets, kids, partners. Skip inside jokes too.</li>
            <li>Sizes are fine. Just don’t add “like the jacket I always wear”.</li>
          </ul>
        )}
      </div>

      <fieldset className="space-y-3">
        <legend className="field-label">Wishlist</legend>
        {value.items.map((it, i) => (
          <div key={i} className="rounded-xl border-[1.5px] border-paper-2 bg-white p-3">
            <div className="flex gap-2 items-start">
              <input
                className="field !border-0 !p-1 !shadow-none font-semibold"
                placeholder={['A cozy hoodie', 'Dark chocolate, the bitter kind', 'Any board game for 2 players'][i] ?? 'Another idea'}
                value={it.text} maxLength={200} aria-label={`Wish ${i + 1}`}
                onChange={(e) => setItem(i, { text: e.target.value })}
              />
              {value.items.length > 1 && (
                <button
                  type="button" className="text-ink-soft hover:text-berry px-2 py-1 text-xl leading-none"
                  aria-label={`Remove wish ${i + 1}`}
                  onClick={() => onChange({ ...value, items: value.items.filter((_, j) => j !== i) })}
                >
                  ×
                </button>
              )}
            </div>
            <input
              className="field !border-0 !p-1 !shadow-none text-sm text-ink-soft"
              placeholder="Shop link (optional)" inputMode="url"
              value={it.link} maxLength={500} aria-label={`Link for wish ${i + 1}`}
              onChange={(e) => setItem(i, { link: e.target.value })}
            />
          </div>
        ))}
        {value.items.length < MAX_ITEMS && (
          <button
            type="button" className="btn btn-ghost btn-small text-ink"
            onClick={() => onChange({ ...value, items: [...value.items, { text: '', link: '' }] })}
          >
            + Add another wish
          </button>
        )}
      </fieldset>

      <div>
        <label className="field-label" htmlFor="notes">Sizes and notes</label>
        <textarea
          id="notes" className="field min-h-24" maxLength={500}
          placeholder="Shirt size M. Loves tea, not coffee. Allergic to peanuts."
          value={value.notes} onChange={(e) => onChange({ ...value, notes: e.target.value })}
        />
      </div>

      {mentioned.length > 0 && (
        <div role="status" className="rounded-lg bg-gold-soft text-ink px-3 py-2 text-[0.95rem]">
          Your wishlist mentions your own name, <strong>{mentioned.join(', ')}</strong>. That gives away whose list this is.
        </div>
      )}
    </div>
  )
}

function safeLink(link: string): string | null {
  try {
    const u = new URL(link)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

export function WishlistView({
  wishlist, emptyText = 'No wishlist yet. Check back later, or ask them in the messages below.',
}: { wishlist: Wishlist; emptyText?: string }) {
  if (wishlist.items.length === 0 && !wishlist.notes) {
    return <p className="text-ink-soft">{emptyText}</p>
  }
  return (
    <div>
      <ul className="space-y-2">
        {wishlist.items.map((it, i) => {
          const href = safeLink(it.link)
          return (
            <li key={i} className="flex gap-3 items-baseline">
              <span className="text-berry font-bold" aria-hidden="true">✦</span>
              <span>
                <span className="font-semibold">{it.text}</span>
                {href && (
                  <>
                    {' '}
                    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-night-3 underline text-sm whitespace-nowrap">
                      {new URL(href).hostname.replace(/^www\./, '')}
                    </a>
                  </>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {wishlist.notes && (
        <p className="mt-4 whitespace-pre-line rounded-lg bg-paper-2/70 px-3 py-2 text-[0.95rem]">{wishlist.notes}</p>
      )}
    </div>
  )
}
