import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Shell } from '../components/ui'

type Shot = { src: string; alt: string; w: number; h: number; caption?: string }
type Step = { title: string; body: ReactNode; shots?: Shot[] }

// Screenshots of the real app with sample data (public/guide). w/h are the display size in CSS pixels.
const shot = (name: string, w: number, h: number, alt: string, caption?: string): Shot => ({ src: `./guide/${name}.webp`, w, h, alt, caption })

function Screenshot({ s, wide }: { s: Shot; wide?: boolean }) {
  return (
    <figure className={wide ? 'w-full' : 'w-full max-w-[19rem]'}>
      <div className="rounded-2xl bg-night-2 p-2.5 ring-1 ring-night-3 shadow-[0_18px_40px_-24px_#050b1f]">
        <img src={s.src} alt={s.alt} width={s.w} height={s.h} loading="lazy" decoding="async" className="block w-full h-auto rounded-xl" />
      </div>
      {s.caption && <figcaption className="mt-2 text-sm text-paper/65">{s.caption}</figcaption>}
    </figure>
  )
}

const PHASES: { heading: string; intro: string; steps: Step[] }[] = [
  {
    heading: 'Joining',
    intro: 'Takes about two minutes.',
    steps: [
      {
        title: 'Open the invite link',
        body: <p>Your organizer sends one link to the whole group, usually in the group chat. Open it on your phone or computer.</p>,
      },
      {
        title: 'Enter your name',
        body: (
          <p>
            Use the name your group knows you by. If someone already has the same name, add an initial, like “Anna B.”
            Only the organizer sees names. Everyone else only sees how many people have joined.
          </p>
        ),
      },
      {
        title: 'Add your wishlist',
        body: (
          <>
            <p>
              Write up to 10 gift ideas. Each one can have a shop link. Use <strong>Sizes and notes</strong> for things like shirt
              size, favourite colours or allergies.
            </p>
            <p className="mt-2">
              Your Kris Kringle sees your wishlist but not your name, so don’t give yourself away. Leave out names (yours,
              family, pets), places only you go, and inside jokes. “A book by Murakami” is fine. “A book for my Osaka trip in
              March” is not.
            </p>
          </>
        ),
        shots: [shot('join-form', 350, 1012, 'The join form filled in: the name Anna, three wishes (a cozy hoodie with a shop link, dark chocolate, a board game), and the note “Shirt size M. Loves tea, not coffee.”', 'The join form, filled in.')],
      },
      {
        title: 'Tap “Join and save my wishlist”',
        body: <p>Your private page opens.</p>,
      },
      {
        title: 'Save your private link',
        body: (
          <>
            <p>
              At the top of your private page is <strong>your private link</strong>. It’s the only way back to your match, so tap{' '}
              <strong>Copy</strong> and save it: bookmark it, or send it to yourself in a chat or email. Don’t share it with anyone.
            </p>
            <p className="mt-2">
              If you come back on the same phone and browser, the link is also on the home page under <strong>On this device</strong>.
            </p>
          </>
        ),
        shots: [shot('save-link', 350, 245, 'The “Save this link now” box with your private link and a Copy button.', 'Tap Copy, then save the link somewhere safe.')],
      },
    ],
  },
  {
    heading: 'While everyone joins',
    intro: 'Until the organizer draws names.',
    steps: [
      {
        title: 'Fix your name or wishlist any time',
        body: (
          <p>
            Open your private link. Tap <strong>Change name</strong> to fix your name, or <strong>Edit</strong> under My wishlist
            to change your wishes. Names are locked once names are drawn. Wishlists stay editable until the party.
          </p>
        ),
        shots: [shot('waiting', 380, 808, 'Your private page before the draw: “Hi Anna, you’re in” with a Change name button, and My wishlist with an Edit button.', 'Your private page before the draw.')],
      },
      {
        title: 'Wait for the draw',
        body: <p>When everyone has joined, the organizer draws names and tells the group. Nobody can join after that.</p>,
      },
    ],
  },
  {
    heading: 'After the draw',
    intro: 'Open your private link again.',
    steps: [
      {
        title: 'See who you’re shopping for',
        body: (
          <>
            <p>
              Under <strong>You’re shopping for</strong> is a codename on a gift tag, with that person’s wishlist. You won’t know
              who it is until the party, and that’s the fun.
            </p>
          </>
        ),
        shots: [shot('shopping-for', 350, 602, 'You’re shopping for: a gift tag reading “To: Dancing Snow Globe”, their wishlist (Bluetooth speaker, hot sauce sampler, a good mystery novel, size XL), and wrapping instructions.', 'Your match: a codename and a wishlist, but no name.')],
      },
      {
        title: 'Check your own secret codename',
        body: (
          <p>
            Tap <strong>Show my codename</strong>. This is you. At the party you’ll pick up the gift with this codename on it.
            Keep it to yourself, because anyone who knows it could work out which wishlist is yours.
          </p>
        ),
        shots: [shot('my-codename', 350, 221, 'Your secret codename, written on a pink tag under “This is you”.', 'Your own codename. Keep it secret.')],
      },
      {
        title: 'Ask questions without giving yourself away',
        body: (
          <p>
            Not sure about a size or colour? Use <strong>Ask [codename]</strong> to message the person you’re shopping for. They
            won’t see who’s asking. If someone asks you something, it shows under <strong>Your Kris Kringle</strong>, and you can
            reply there. There are no notifications, so check your page now and then.
          </p>
        ),
        shots: [
          shot('chat-ask', 350, 333, 'Ask Dancing Snow Globe: you asked “Do you prefer milk or dark chocolate?” and they replied “Dark, please. Thank you!”', 'Asking the person you shop for.'),
          shot('chat-santa', 350, 354, 'Your Kris Kringle: a question from your Kris Kringle and your reply, with no names shown.', 'Answering the person who shops for you.'),
        ],
      },
      {
        title: 'Buy and wrap the gift',
        body: (
          <>
            <p>Stay within the budget shown at the top of your page. Then write the codename on the gift tag:</p>
            <p className="mt-2">
              <span className="hand text-3xl text-gold">To: Dancing Snow Globe</span>
            </p>
            <p className="mt-2">Don’t write your own name anywhere on the gift or the wrapping.</p>
          </>
        ),
      },
    ],
  },
  {
    heading: 'Party day',
    intro: 'Bring the wrapped gift.',
    steps: [
      {
        title: 'Put your gift with the others',
        body: <p>Place it on the gift table with the codename tag showing.</p>,
      },
      {
        title: 'Watch the reveal',
        body: (
          <p>
            At party time the organizer opens the reveal on a TV or laptop. Each codename flips over to show who it is and who
            their Kris Kringle was. Your private page shows the names too.
          </p>
        ),
        shots: [shot('reveal', 700, 479, 'The reveal screen: gift tags that flip over when tapped. Two have flipped to show who the codename is and who their Kris Kringle was.', 'The reveal on a TV or laptop. Each tag flips to show a name.')],
      },
      {
        title: 'Pick up your gift',
        body: <p>Find the gift with your own codename on it. Merry Christmas!</p>,
      },
    ],
  },
]

const FAQ: [string, ReactNode][] = [
  [
    'I lost my private link. What now?',
    <>
      First look on the home page under <strong>On this device</strong>, using the phone and browser you joined with. If it isn’t
      there and names haven’t been drawn yet, ask the organizer to remove you, then join again with the invite link. After the
      draw a lost link can’t be recovered, not even by the organizer, so save it when you join.
    </>,
  ],
  [
    'Who can see my wishlist?',
    'Only the person shopping for you, and they don’t see your name. The organizer can’t see wishlists.',
  ],
  [
    'Who can see my name?',
    'The organizer, so they know who has joined. Everyone else sees only the number of people. All names come out at the reveal.',
  ],
  [
    'Can I use my link on another phone or computer?',
    'Yes. Open your private link anywhere. It works on any device.',
  ],
  [
    'Can the organizer see who has who?',
    'No. The draw happens on the server, and the organizer’s page only shows who joined and whether they’ve opened their match. That’s why the organizer can play too.',
  ],
  [
    'Can I change my wishlist after the draw?',
    'Yes, until the party starts. The person shopping for you sees the change right away.',
  ],
  [
    'Someone already has my name.',
    'Add an initial or a nickname, like “Anna B.” Names have to be different within a group.',
  ],
]

export default function Guide() {
  let n = 0
  return (
    <Shell>
      <h1 className="text-4xl sm:text-5xl font-extrabold">How to play</h1>
      <p className="mt-4 text-lg text-paper/85">
        A guide for everyone joining a Kris Kringle on this site. You shop for a secret codename, and nobody finds out who’s
        who until the party.
      </p>

      {PHASES.map((phase) => (
        <section key={phase.heading} className="mt-10" aria-labelledby={`ph-${phase.heading}`}>
          <h2 id={`ph-${phase.heading}`} className="text-2xl font-extrabold">{phase.heading}</h2>
          <p className="text-paper/70 mt-1">{phase.intro}</p>
          <ol className="mt-5 space-y-6" start={n + 1}>
            {phase.steps.map((s) => {
              n += 1
              return (
                <li key={s.title} className="grid grid-cols-[2.6rem_1fr] gap-3">
                  <span className="hand text-4xl text-gold leading-none" aria-hidden="true">{n}</span>
                  <div>
                    <h3 className="text-lg font-bold">{s.title}</h3>
                    <div className="text-paper/85 mt-1">{s.body}</div>
                    {s.shots && (
                      <div className={`mt-4 flex flex-col sm:flex-row gap-4 ${s.shots.length > 1 ? 'sm:items-start' : ''}`}>
                        {s.shots.map((sh) => <Screenshot key={sh.src} s={sh} wide={sh.w > 400} />)}
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      ))}

      <section className="paper p-5 mt-12" aria-labelledby="faq-h">
        <h2 id="faq-h" className="text-2xl font-extrabold">Questions</h2>
        <div className="mt-3 divide-y divide-paper-2">
          {FAQ.map(([q, a]) => (
            <details key={q} className="py-3 group">
              <summary className="cursor-pointer font-semibold list-none flex justify-between gap-3">
                {q}
                <span className="text-ink-soft group-open:rotate-45 transition-transform" aria-hidden="true">+</span>
              </summary>
              <p className="mt-2 text-ink-soft">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <p className="mt-10 text-paper/70">
        Organizing a group? <Link to="/" className="text-gold underline">Start one from the home page</Link>.
      </p>
    </Shell>
  )
}
