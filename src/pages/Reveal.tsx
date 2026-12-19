import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import confetti from 'canvas-confetti'
import { api } from '../lib/api'
import { formatParty, useCountdown, useLoad } from '../lib/util'
import { Countdown, ErrorNote, Loading, Shell } from '../components/ui'

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Reveal() {
  const { eventId = '' } = useParams()
  const { data, error, loading, reload } = useLoad(() => api.reveal(eventId), [eventId])
  const [flipped, setFlipped] = useState<Set<number>>(new Set())
  const c = useCountdown(data?.party_at, data?.now)

  // When the countdown hits zero, ask the server again (it decides, not this device).
  const locked = data?.locked
  const done = c?.done
  useEffect(() => {
    if (locked && done) {
      const t = setTimeout(() => void reload(true), 1500)
      return () => clearTimeout(t)
    }
  }, [locked, done, reload])

  if (loading) return <Shell><Loading /></Shell>
  if (error || !data) return <Shell><ErrorNote>{error}</ErrorNote></Shell>

  if (data.locked) {
    return (
      <Shell>
        <section className="text-center pt-10">
          <h1 className="text-4xl sm:text-5xl font-extrabold">{data.name}</h1>
          <p className="mt-6 text-paper/85 text-lg">
            {data.status === 'open' ? 'Names haven’t been drawn yet.' : 'The reveal is locked until the party.'}
          </p>
          <p className="mt-1 text-paper/70">{formatParty(data.party_at)}</p>
          <div className="flex justify-center mt-8">
            <Countdown to={data.party_at} serverNow={data.now} className="text-gold scale-125" />
          </div>
        </section>
      </Shell>
    )
  }

  const chain = data.chain ?? []
  const allDone = flipped.size === chain.length

  function flip(i: number) {
    if (flipped.has(i)) return
    const next = new Set(flipped)
    next.add(i)
    setFlipped(next)
    if (!reduceMotion()) {
      confetti({
        particleCount: next.size === chain.length ? 220 : 60,
        spread: next.size === chain.length ? 110 : 60,
        origin: { y: 0.7 },
        colors: ['#f5b82e', '#c81e5b', '#f3f5fb', '#1f7a5a'],
        disableForReducedMotion: true,
      })
    }
    setTimeout(() => document.getElementById(`card-${i + 1}`)?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' }), 700)
  }

  const nextIndex = chain.findIndex((_, i) => !flipped.has(i))

  return (
    <Shell wide>
      <section className="text-center mb-10">
        <h1 className="text-4xl sm:text-6xl font-extrabold">{data.name}</h1>
        <p className="mt-3 text-paper/80 text-lg">Tap each codename to find out who it is and who their Kris Kringle was.</p>
        <div className="mt-5 flex justify-center gap-3">
          {nextIndex >= 0 && <button type="button" className="btn btn-gold" onClick={() => flip(nextIndex)}>Reveal next</button>}
          {!allDone && (
            <button type="button" className="btn btn-ghost" onClick={() => setFlipped(new Set(chain.map((_, i) => i)))}>Show everyone</button>
          )}
        </div>
      </section>

      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {chain.map((p, i) => {
          const isOpen = flipped.has(i)
          return (
            <li key={i} id={`card-${i}`}>
              <button
                type="button" onClick={() => flip(i)} aria-pressed={isOpen}
                aria-label={isOpen ? `${p.codename} is ${p.name}. Kris Kringle: ${p.santa}` : `Reveal ${p.codename}`}
                className={`flip block w-full text-left ${isOpen ? 'is-flipped' : ''}`}
              >
                <div className="flip-inner min-h-40">
                  <div className="flip-face tag tag-gold min-h-40 flex flex-col justify-center">
                    <div className="text-sm font-semibold opacity-75">To:</div>
                    <div className="hand text-4xl mt-1">{p.codename}</div>
                    <div className="text-sm opacity-60 mt-3">Tap to reveal</div>
                  </div>
                  <div className="flip-face flip-back tag tag-berry flex flex-col justify-center">
                    <div className="text-sm font-semibold opacity-80">{p.codename} is</div>
                    <div className="text-3xl font-extrabold mt-1 leading-tight">{p.name}</div>
                    <div className="text-sm mt-3 opacity-90">Kris Kringle: <strong>{p.santa}</strong></div>
                  </div>
                </div>
              </button>
            </li>
          )
        })}
      </ol>

      {allDone && chain.length > 0 && (
        <p className="text-center mt-10 text-lg text-paper/85">
          The full loop: {chain.map((p) => p.santa).concat(chain[chain.length - 1].name).join(' → ')}
        </p>
      )}
    </Shell>
  )
}
