import { useEffect, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Shell } from '../components/ui'

// Short, big-text player guide in four languages. Button names stay in English
// because that is what the app shows; <B> draws them like the real buttons.

type Lang = 'en' | 'taglish' | 'tl' | 'ceb'
const LANGS: [Lang, string][] = [['en', 'English'], ['taglish', 'Taglish'], ['tl', 'Tagalog'], ['ceb', 'Bisaya']]
const STORE = 'kk.guide.lang'

type ShotKey = 'join-form' | 'save-link' | 'shopping-for' | 'my-codename' | 'chat-ask' | 'reveal'
const SHOTS: Record<ShotKey, { w: number; h: number; alt: string; wide?: boolean }> = {
  'join-form': { w: 350, h: 1012, alt: 'The join form: name, wishlist, sizes and notes, and the Join and save my wishlist button.' },
  'save-link': { w: 350, h: 245, alt: 'The Save this link now box with your private link and a Copy button.' },
  'shopping-for': { w: 350, h: 602, alt: 'You’re shopping for: a gift tag with a codename, and that person’s wishlist.' },
  'my-codename': { w: 350, h: 221, alt: 'Your own secret codename on a pink tag, under This is you.' },
  'chat-ask': { w: 350, h: 333, alt: 'A question sent to a codename, and their answer.' },
  reveal: { w: 700, h: 479, alt: 'The reveal screen: gift tags that flip over to show names.', wide: true },
}

type Step = { title: ReactNode; text?: ReactNode; shot?: ShotKey; tag?: boolean }
type Guide = {
  title: string
  intro: string
  language: string
  sections: { heading: string; steps: Step[]; tip?: ReactNode }[]
  faqTitle: string
  faq: [string, ReactNode][]
  organizer: ReactNode
}

/** A button name, drawn like the button in the app. */
function B({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block whitespace-nowrap rounded-full bg-berry text-white font-bold px-3 py-0.5 mx-0.5 text-[0.95em] align-baseline">
      {children}
    </span>
  )
}

const TAG_EXAMPLE = 'Dancing Snow Globe'

const GUIDES: Record<Lang, Guide> = {
  en: {
    title: 'How to play',
    intro: 'You buy a gift for a secret codename. Names are revealed at the party.',
    language: 'Language',
    sections: [
      {
        heading: 'Joining',
        steps: [
          { title: 'Open the invite link.', text: 'The organizer sends it in the group chat.' },
          { title: 'Type your name and wishlist.', text: 'Don’t write anything that shows it’s yours.', shot: 'join-form' },
          { title: <>Tap <B>Join and save my wishlist</B></> },
          { title: 'Save your private link.', text: <>Tap <B>Copy</B> and send it to yourself. Don’t share it.</>, shot: 'save-link' },
        ],
        tip: <>Before the draw, you can still fix your name <B>Change name</B> or your wishlist <B>Edit</B></>,
      },
      {
        heading: 'After the draw',
        steps: [
          { title: 'Open your private link again.', text: 'You’ll see a codename and their wishlist. Buy a gift from the list.', shot: 'shopping-for' },
          { title: <>Tap <B>Show my codename</B></>, text: 'That’s your codename. Keep it secret.', shot: 'my-codename' },
          { title: 'Have a question? Send a message.', text: 'They won’t know it’s you.', shot: 'chat-ask' },
          { title: 'Write the codename on the gift.', text: 'Don’t write your own name.', tag: true },
        ],
      },
      {
        heading: 'Party day',
        steps: [
          { title: 'Put the gift on the table.', text: 'Wait for the reveal.', shot: 'reveal' },
          { title: 'Take the gift with your codename.', text: 'Merry Christmas!' },
        ],
      },
    ],
    faqTitle: 'Questions',
    faq: [
      ['Lost your link?', <>Look on the home page under <strong>On this device</strong>. Before the draw, the organizer can remove you so you can join again. After the draw, it can’t be recovered.</>],
      ['Who sees my wishlist?', 'Only the person buying for you. They don’t see your name.'],
      ['Who sees my name?', 'Only the organizer. Everyone sees all names at the party.'],
    ],
    organizer: <>Organizing a group? <Link to="/" className="text-gold underline">Start one here</Link>.</>,
  },

  taglish: {
    title: 'Paano maglaro',
    intro: 'Bibili ka ng gift para sa isang secret codename. Malalaman lang kung sino-sino sa party.',
    language: 'Language',
    sections: [
      {
        heading: 'Pag-join',
        steps: [
          { title: 'I-open ang invite link.', text: 'Ise-send ito ng organizer sa group chat.' },
          { title: 'I-type ang name mo at wishlist.', text: 'Huwag maglagay ng clue na sa’yo ito.', shot: 'join-form' },
          { title: <>I-tap ang <B>Join and save my wishlist</B></> },
          { title: 'I-save ang private link mo.', text: <>I-tap ang <B>Copy</B> at i-send sa sarili mo. Huwag i-share kahit kanino.</>, shot: 'save-link' },
        ],
        tip: <>Bago ang draw, puwede mo pang ayusin ang name mo <B>Change name</B> o ang wishlist mo <B>Edit</B></>,
      },
      {
        heading: 'Pagkatapos ng draw',
        steps: [
          { title: 'I-open ulit ang private link mo.', text: 'Makikita mo ang isang codename at ang wishlist niya. Bumili ng gift mula sa list.', shot: 'shopping-for' },
          { title: <>I-tap ang <B>Show my codename</B></>, text: '’Yan ang codename mo. Secret lang dapat.', shot: 'my-codename' },
          { title: 'May tanong? Mag-send ng message.', text: 'Hindi niya malalaman na ikaw ’yan.', shot: 'chat-ask' },
          { title: 'Isulat ang codename sa gift.', text: 'Huwag isulat ang name mo.', tag: true },
        ],
      },
      {
        heading: 'Sa party',
        steps: [
          { title: 'Ilagay ang gift sa table.', text: 'Hintayin ang reveal.', shot: 'reveal' },
          { title: 'Kunin ang gift na may codename mo.', text: 'Merry Christmas!' },
        ],
      },
    ],
    faqTitle: 'Mga tanong',
    faq: [
      ['Nawala ang link mo?', <>Tingnan sa home page, sa <strong>On this device</strong>. Bago ang draw, puwede kang i-remove ng organizer para makapag-join ulit. Pagkatapos ng draw, hindi na ito mababawi.</>],
      ['Sino ang nakakakita ng wishlist ko?', 'Yung bibili lang ng gift mo. Hindi niya makikita ang name mo.'],
      ['Sino ang nakakakita ng name ko?', 'Ang organizer lang. Sa party, makikita na ng lahat.'],
    ],
    organizer: <>Ikaw ba ang organizer? <Link to="/" className="text-gold underline">Mag-start ng group dito</Link>.</>,
  },

  tl: {
    title: 'Paano sumali',
    intro: 'Bibili ka ng regalo para sa isang lihim na pangalan (codename). Malalaman lang kung sino-sino sa mismong salu-salo.',
    language: 'Wika',
    sections: [
      {
        heading: 'Pagsali',
        steps: [
          { title: 'Buksan ang link ng paanyaya.', text: 'Ipapadala ito ng tagapag-ayos sa inyong group chat.' },
          { title: 'Isulat ang iyong pangalan at mga hiling na regalo.', text: 'Huwag magsulat ng anumang magpapakilala sa iyo.', shot: 'join-form' },
          { title: <>Pindutin ang <B>Join and save my wishlist</B></> },
          { title: 'Itago ang iyong sariling link.', text: <>Pindutin ang <B>Copy</B> at ipadala sa iyong sarili. Huwag itong ibigay sa iba.</>, shot: 'save-link' },
        ],
        tip: <>Bago ang bunutan, maaari mo pang baguhin ang iyong pangalan <B>Change name</B> o ang iyong mga hiling <B>Edit</B></>,
      },
      {
        heading: 'Pagkatapos ng bunutan',
        steps: [
          { title: 'Buksan muli ang iyong link.', text: 'Makikita mo ang isang lihim na pangalan at ang kanyang mga hiling. Pumili ng regalo mula roon.', shot: 'shopping-for' },
          { title: <>Pindutin ang <B>Show my codename</B></>, text: 'Iyan ang iyong lihim na pangalan. Huwag itong sabihin kaninuman.', shot: 'my-codename' },
          { title: 'May tanong? Magpadala ng mensahe.', text: 'Hindi niya malalaman na ikaw ito.', shot: 'chat-ask' },
          { title: 'Isulat ang lihim na pangalan sa regalo.', text: 'Huwag isulat ang iyong tunay na pangalan.', tag: true },
        ],
      },
      {
        heading: 'Sa araw ng salu-salo',
        steps: [
          { title: 'Ilagay ang regalo sa mesa.', text: 'Hintayin ang pagbubunyag ng mga pangalan.', shot: 'reveal' },
          { title: 'Kunin ang regalong may lihim mong pangalan.', text: 'Maligayang Pasko!' },
        ],
      },
    ],
    faqTitle: 'Mga tanong',
    faq: [
      ['Nawala ang iyong link?', <>Tingnan sa unang pahina, sa ilalim ng <strong>On this device</strong>. Bago ang bunutan, maaari kang alisin ng tagapag-ayos upang makasali muli. Pagkatapos ng bunutan, hindi na ito maibabalik.</>],
      ['Sino ang nakakakita ng aking mga hiling?', 'Ang bibili lamang ng iyong regalo. Hindi niya makikita ang iyong pangalan.'],
      ['Sino ang nakakakita ng aking pangalan?', 'Ang tagapag-ayos lamang. Sa salu-salo, makikita na ito ng lahat.'],
    ],
    organizer: <>Ikaw ba ang tagapag-ayos? <Link to="/" className="text-gold underline">Magsimula ng grupo rito</Link>.</>,
  },

  ceb: {
    title: 'Unsaon pag-apil',
    intro: 'Mopalit ka og regalo para sa usa ka sekretong ngalan (codename). Mahibaw-an ra kung kinsa sa party.',
    language: 'Pinulongan',
    sections: [
      {
        heading: 'Pag-apil',
        steps: [
          { title: 'Ablihi ang invite link.', text: 'Ang organizer ang mopadala niini sa inyong group chat.' },
          { title: 'Isulat ang imong ngalan ug wishlist.', text: 'Ayaw isulat bisan unsa nga makapaila nga imo kini.', shot: 'join-form' },
          { title: <>Pinduta ang <B>Join and save my wishlist</B></> },
          { title: 'Tipigi ang imong private link.', text: <>Pinduta ang <B>Copy</B> ug ipadala sa imong kaugalingon. Ayaw kini ihatag sa uban.</>, shot: 'save-link' },
        ],
        tip: <>Sa dili pa ang bunutan, pwede pa nimo usbon ang imong ngalan <B>Change name</B> o wishlist <B>Edit</B></>,
      },
      {
        heading: 'Human sa bunutan',
        steps: [
          { title: 'Ablihi pag-usab ang imong private link.', text: 'Makita nimo ang usa ka codename ug iyang wishlist. Palit og regalo gikan sa lista.', shot: 'shopping-for' },
          { title: <>Pinduta ang <B>Show my codename</B></>, text: 'Kini ang imong codename. Ayaw kini isulti bisan kang kinsa.', shot: 'my-codename' },
          { title: 'Naa kay pangutana? Padala og mensahe.', text: 'Dili niya mahibaw-an nga ikaw kini.', shot: 'chat-ask' },
          { title: 'Isulat ang codename sa regalo.', text: 'Ayaw isulat ang imong ngalan.', tag: true },
        ],
      },
      {
        heading: 'Sa adlaw sa party',
        steps: [
          { title: 'Ibutang ang regalo sa lamesa.', text: 'Hulata ang reveal.', shot: 'reveal' },
          { title: 'Kuhaa ang regalo nga naay imong codename.', text: 'Malipayong Pasko!' },
        ],
      },
    ],
    faqTitle: 'Mga pangutana',
    faq: [
      ['Nawala ang imong link?', <>Tan-awa sa home page, sa <strong>On this device</strong>. Sa dili pa ang bunutan, pwede ka tangtangon sa organizer aron makaapil pag-usab. Human sa bunutan, dili na kini mabawi.</>],
      ['Kinsa ang makakita sa akong wishlist?', 'Ang mopalit ra sa imong regalo. Dili niya makita ang imong ngalan.'],
      ['Kinsa ang makakita sa akong ngalan?', 'Ang organizer ra. Sa party, makita na sa tanan.'],
    ],
    organizer: <>Ikaw ba ang organizer? <Link to="/" className="text-gold underline">Pagsugod og grupo dinhi</Link>.</>,
  },
}

function isLang(v: string | null): v is Lang {
  return v === 'en' || v === 'taglish' || v === 'tl' || v === 'ceb'
}

function Screenshot({ k }: { k: ShotKey }) {
  const s = SHOTS[k]
  return (
    <div className={`mt-4 ${s.wide ? 'w-full' : 'w-full max-w-[19rem]'} rounded-2xl bg-night-2 p-2.5 ring-1 ring-night-3`}>
      <img src={`./guide/${k}.webp`} alt={s.alt} width={s.w} height={s.h} loading="lazy" decoding="async" className="block w-full h-auto rounded-xl" />
    </div>
  )
}

export default function Guide() {
  const [params, setParams] = useSearchParams()
  const fromUrl = params.get('lang')
  let saved: string | null = null
  try { saved = localStorage.getItem(STORE) } catch { /* private mode */ }
  const lang: Lang = isLang(fromUrl) ? fromUrl : isLang(saved) ? saved : 'en'
  const g = GUIDES[lang]

  useEffect(() => {
    try { localStorage.setItem(STORE, lang) } catch { /* ignore */ }
    document.documentElement.lang = lang === 'ceb' ? 'ceb' : lang === 'en' ? 'en' : 'tl'
    return () => { document.documentElement.lang = 'en' }
  }, [lang])

  let n = 0
  return (
    <Shell>
      <div role="group" aria-label={g.language} className="flex flex-wrap gap-2 mb-8">
        {LANGS.map(([code, label]) => (
          <button
            key={code} type="button" aria-pressed={code === lang}
            onClick={() => setParams({ lang: code }, { replace: true })}
            className={`btn ${code === lang ? 'btn-gold' : 'btn-ghost'} text-lg`}
          >
            {label}
          </button>
        ))}
      </div>

      <h1 className="text-4xl sm:text-5xl font-extrabold">{g.title}</h1>
      <p className="mt-4 text-xl text-paper/90">{g.intro}</p>

      {g.sections.map((sec) => (
        <section key={sec.heading} className="mt-12" aria-label={sec.heading}>
          <h2 className="text-3xl font-extrabold text-gold">{sec.heading}</h2>
          <ol className="mt-6 space-y-9" start={n + 1}>
            {sec.steps.map((st, i) => {
              n += 1
              return (
                <li key={i} className="grid grid-cols-[2.8rem_1fr] gap-3">
                  <span className="hand text-5xl text-gold leading-none" aria-hidden="true">{n}</span>
                  <div>
                    <h3 className="text-[1.4rem] font-bold leading-snug">{st.title}</h3>
                    {st.text && <p className="mt-1.5 text-[1.2rem] text-paper/90 leading-relaxed">{st.text}</p>}
                    {st.tag && (
                      <p className="mt-3 inline-block rounded-xl bg-gold-soft text-ink px-4 py-2">
                        <span className="hand text-3xl">To: {TAG_EXAMPLE}</span>
                      </p>
                    )}
                    {st.shot && <Screenshot k={st.shot} />}
                  </div>
                </li>
              )
            })}
          </ol>
          {sec.tip && (
            <p className="mt-8 rounded-2xl bg-night-2 p-4 text-[1.15rem] leading-relaxed">💡 {sec.tip}</p>
          )}
        </section>
      ))}

      <section className="paper p-5 mt-14" aria-label={g.faqTitle}>
        <h2 className="text-3xl font-extrabold">{g.faqTitle}</h2>
        <dl className="mt-4 space-y-5">
          {g.faq.map(([q, a]) => (
            <div key={q}>
              <dt className="text-[1.2rem] font-bold">{q}</dt>
              <dd className="mt-1 text-[1.1rem] text-ink-soft leading-relaxed">{a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-10 text-lg text-paper/80">{g.organizer}</p>
    </Shell>
  )
}
