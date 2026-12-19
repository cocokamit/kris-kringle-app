import { useState, type FormEvent } from 'react'
import type { Message } from '../lib/api'
import { PaperError } from './ui'

export function Chat({
  title, hint, messages, theirLabel, onSend, emptyText,
}: {
  title: string
  hint: string
  messages: Message[]
  theirLabel: string
  emptyText: string
  onSend: (body: string) => Promise<void>
}) {
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send(e: FormEvent) {
    e.preventDefault()
    if (!body.trim()) return
    setBusy(true)
    setError(null)
    try {
      await onSend(body)
      setBody('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="paper p-5" aria-label={title}>
      <h3 className="text-xl font-extrabold">{title}</h3>
      <p className="text-sm text-ink-soft mt-1">{hint}</p>
      <ul className="mt-4 space-y-2" aria-live="polite">
        {messages.length === 0 && <li className="text-ink-soft text-[0.95rem]">{emptyText}</li>}
        {messages.map((m, i) => (
          <li key={i} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-2xl px-3 py-2 ${m.mine ? 'bg-night text-paper rounded-br-sm' : 'bg-paper-2 text-ink rounded-bl-sm'}`}>
              <div className="text-xs opacity-70">{m.mine ? 'You' : theirLabel}</div>
              <div className="whitespace-pre-line break-words">{m.body}</div>
            </div>
          </li>
        ))}
      </ul>
      <form onSubmit={send} className="mt-4 flex gap-2">
        <input
          className="field" maxLength={500} value={body} onChange={(e) => setBody(e.target.value)}
          placeholder="Write a message" aria-label={`Message: ${title}`}
        />
        <button className="btn btn-berry btn-small shrink-0" disabled={busy || !body.trim()}>{busy ? 'Sending…' : 'Send'}</button>
      </form>
      {error && <div className="mt-2"><PaperError>{error}</PaperError></div>}
    </section>
  )
}
