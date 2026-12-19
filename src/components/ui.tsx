import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { copyText, useCountdown } from '../lib/util'

export function Star({ className = '' }: { className?: string }) {
  // A parol: five-point lantern star with a glowing center.
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d="M32 4l7.4 17.2L58 22.6 44 34.8 48.2 53 32 43.4 15.8 53 20 34.8 6 22.6l18.6-1.4z" fill="var(--color-gold)" />
      <circle cx="32" cy="30" r="5.5" fill="var(--color-berry)" />
      <path d="M26 54l-2 8M32 50v10M38 54l2 8" stroke="var(--color-gold)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-dvh flex flex-col">
      <header className="px-5 pt-5">
        <Link to="/" className="inline-flex items-center gap-2 text-paper no-underline font-bold text-lg">
          <Star className="w-8 h-8" />
          Kris Kringle
        </Link>
      </header>
      <main className={`w-full mx-auto px-5 pt-6 pb-20 flex-1 ${wide ? 'max-w-5xl' : 'max-w-xl'}`}>{children}</main>
    </div>
  )
}

export function Tag({
  label, value, tone = 'paper', size = 'lg', className = '',
}: {
  label: string; value: ReactNode; tone?: 'paper' | 'gold' | 'berry'; size?: 'md' | 'lg' | 'xl'; className?: string
}) {
  const text = size === 'xl' ? 'text-5xl sm:text-6xl' : size === 'lg' ? 'text-4xl' : 'text-3xl'
  return (
    <div className={`tag ${tone === 'gold' ? 'tag-gold' : tone === 'berry' ? 'tag-berry' : ''} ${className}`}>
      <div className="text-sm font-semibold opacity-75">{label}</div>
      <div className={`hand ${text} mt-1 break-words`}>{value}</div>
    </div>
  )
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="rounded-xl bg-berry/15 text-[#ffd6e4] border border-berry/50 px-4 py-3 text-[0.95rem]">
      {children}
    </div>
  )
}

export function PaperError({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="rounded-lg bg-[#fde7ef] text-berry-dark px-3 py-2 text-[0.95rem] font-medium">
      {children}
    </div>
  )
}

export function Loading({ what = 'Loading' }: { what?: string }) {
  return <p className="text-paper/70 py-10" aria-live="polite">{what}…</p>
}

export function CopyField({ value, label, dark = false }: { value: string; label: string; dark?: boolean }) {
  const [copied, setCopied] = useState(false)
  return (
    <div>
      <span className="field-label">{label}</span>
      <div className="flex gap-2">
        <input
          readOnly value={value} aria-label={label}
          onFocus={(e) => e.currentTarget.select()}
          className={`field text-sm ${dark ? '!bg-night-2 !text-paper !border-night-3' : ''}`}
        />
        <button
          type="button" className={`btn btn-small shrink-0 ${dark ? 'btn-gold' : 'btn-berry'}`}
          onClick={async () => { if (await copyText(value)) { setCopied(true); setTimeout(() => setCopied(false), 1800) } }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

export function ShareButton({ title, text, url }: { title: string; text: string; url: string }) {
  if (typeof navigator === 'undefined' || !('share' in navigator)) return null
  return (
    <button type="button" className="btn btn-ghost btn-small" onClick={() => navigator.share({ title, text, url }).catch(() => {})}>
      Share…
    </button>
  )
}

export function Countdown({ to, serverNow, className = '' }: { to: string; serverNow?: string; className?: string }) {
  const c = useCountdown(to, serverNow)
  if (!c) return null
  if (c.done) return <span className={className}>It's party time!</span>
  const parts: [number, string][] = [[c.days, 'days'], [c.hours, 'hours'], [c.minutes, 'min'], [c.seconds, 'sec']]
  return (
    <div className={`flex gap-3 ${className}`} aria-label={`${c.days} days, ${c.hours} hours, ${c.minutes} minutes left`}>
      {parts.map(([n, l]) => (
        <div key={l} className="text-center min-w-[3.2rem]">
          <div className="text-3xl font-extrabold tabular-nums">{String(n).padStart(2, '0')}</div>
          <div className="text-xs opacity-70">{l}</div>
        </div>
      ))}
    </div>
  )
}

/** "Save your link" note shown right after someone gets a private link. */
export function SaveLinkNote({ url, who }: { url: string; who: 'player' | 'organizer' }) {
  return (
    <section className="paper p-5 mb-6 border-2 border-gold" aria-labelledby="save-link">
      <h2 id="save-link" className="text-2xl font-extrabold">Save this link now</h2>
      <p className="mt-2 text-ink-soft">
        {who === 'player'
          ? 'This is your private link. It is the only way back to your match, so bookmark it or send it to yourself. Don’t share it.'
          : 'This is your organizer link. It is the only way back to this page, so bookmark it or send it to yourself.'}
      </p>
      <div className="mt-4"><CopyField value={url} label={who === 'player' ? 'Your private link' : 'Your organizer link'} /></div>
    </section>
  )
}
