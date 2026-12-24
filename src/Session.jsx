import { useEffect, useRef, useState } from 'react'
import { call, explain } from './api.js'
import { playBlob, say } from './audio.js'
import { startCall } from './live.js'
import { allLessons, dueKeys, finish, findPhrase, grade, mixRound, oldLines, plain, saidIt, savedStep, saveStep, setTiming, useStore, wordRound } from './store.js'
import { swapsFor } from './swaps.js'
import { Drill } from './Drill.jsx'
import { SpellDrill } from './Spell.jsx'
import { starters } from './links.js'
import Player from './Player.jsx'
import { Caption, Recorder } from './ui.jsx'

const STEPS = ['warm', 'watch', 'shadow', 'swap', 'live', 'spell']
const NAMES = { warm: 'سخّن', watch: 'شف', shadow: 'قلّد', swap: 'بدّل', live: 'عِشها', spell: 'اكتب' }

export default function Session({ lessonId, ai, onExit }) {
  const s = useStore()
  const lesson = allLessons(s).find((l) => l.id === lessonId)
  const [due] = useState(() => dueKeys(s))
  const [mix] = useState(() => mixRound(s))
  const [spelling] = useState(() => wordRound('spell', s, 3))
  const [step, setStep] = useState(() => savedStep(lessonId, s) || STEPS[0])
  const [i, setI] = useState(0)
  const [over, setOver] = useState(false)
  const player = useRef(null)

  const at = STEPS.indexOf(step)
  const go = () => {
    player.current?.pause()
    setI(0)
    const n = STEPS[at + 1]
    if (n) {
      setStep(n)
      saveStep(lessonId, n)
    } else {
      finish(lesson)
      setOver(true)
    }
  }

  useEffect(() => void window.scrollTo(0, 0), [step, i, over])

  if (over) return <Done lesson={lesson} onExit={onExit} />

  const review = step === 'warm' && i < due.length ? findPhrase(due[i], s) : null
  const phrase = lesson.phrases[i]
  const total = lesson.phrases.length

  return (
    <main className="page session">
      <header className="top">
        <button className="link" onClick={onExit}>اطلع</button>
        <ol className="steps">
          {STEPS.map((x, n) => (
            <li key={x} aria-current={x === step ? 'step' : undefined} className={n < at ? 'past' : ''}>{NAMES[x]}</li>
          ))}
        </ol>
      </header>
      {(review || step === 'watch' || step === 'shadow') && <Player ref={player} lesson={review?.lesson || lesson} />}
      {review && <Before key={due[i]} p={review.phrase} n={i + 1} total={due.length} player={player} onNext={() => (player.current?.pause(), setI(i + 1))} />}
      {step === 'warm' && !review && (mix.length ? <Drill items={mix} refill={() => wordRound(null, undefined, 100)} onDone={go} /> : <Skip onNext={go} />)}
      {step === 'watch' && <Watch lesson={lesson} player={player} ai={ai} onNext={go} />}
      {step === 'shadow' && (
        <Shadow key={phrase.key} p={phrase} n={i + 1} total={total} player={player} ai={ai} onNext={() => (i + 1 < total ? setI(i + 1) : go())} />
      )}
      {step === 'swap' && <Swap lesson={lesson} onNext={go} />}
      {step === 'live' && <Live lesson={lesson} ai={ai} onNext={go} />}
      {step === 'spell' && (spelling.length ? <SpellDrill items={spelling} onDone={go} /> : <Skip onNext={go} />)}
    </main>
  )
}

function Skip({ onNext }) {
  return <section className="work"><h2>ما عليك شي هنا اليوم</h2><div className="dock"><button className="btn big" onClick={onNext}>كمّل</button></div></section>
}

function Swap({ lesson, onNext }) {
  const [items] = useState(() => swapsFor(lesson))
  return items.length ? <Drill items={items} track={false} onDone={onNext} /> : <Skip onNext={onNext} />
}

function Watch({ lesson, player, ai, onNext }) {
  const [seen, setSeen] = useState(0)
  const [on, setOn] = useState(false)
  const play = async () => {
    setOn(true)
    if (await player.current.play(lesson.start, lesson.end)) setSeen((x) => x + 1)
    setOn(false)
  }
  return (
    <section className="work">
      <h2>{seen ? 'احكها لصاحبك' : 'شف المشهد وأنت مرتاح'}</h2>
      {seen === 0 && <p>{lesson.before}</p>}
      {seen === 0 ? (
        <p className="quiet">بدون ترجمة. لا توقف عند كل كلمة، المهم تمسك السالفة.</p>
      ) : (
        <>
          <Retell lesson={lesson} ai={ai} onStart={() => player.current?.pause()} />
          <p className="quiet">تعابير تناسب جو المشهد. جرّب تدخّل وحدة في حكايتك.</p>
          <ul className="words">
            {lesson.words.map((w) => (
              <li key={w.en}>
                <button onClick={() => say(w.en)}>
                  <span dir="ltr" lang="en">{w.en}</span>
                  <small>{w.ar}</small>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="dock">
        <button className={seen ? 'btn ghost' : 'btn big'} onClick={play} disabled={on}>
          {on ? 'يشتغل…' : seen ? 'شفه مرة ثانية' : 'شغّل المشهد'}
        </button>
        {(seen > 0 || on) && <button className="btn big" onClick={onNext}>عطني الجمل</button>}
      </div>
    </section>
  )
}

const ROUNDS = [40, 30, 20]

function Retell({ lesson, ai, onStart }) {
  const [busy, setBusy] = useState(false)
  const [takes, setTakes] = useState([])
  const [told, setTold] = useState(null)
  const n = takes.length
  const done = async (blob, wav) => {
    if (wav.silent) return setTold({ ...told, error: 'ما انسمع شي. قرّب من المايك وسجّل مرة ثانية.' })
    setTakes([...takes, blob])
    if (told?.error) setTold(null)
    if (n > 0 || !ai.gemini) return
    setBusy(true)
    try {
      const r = await call('retell', { audio: wav.base64, before: lesson.before })
      setTold(r.silent ? { error: 'ما انسمع كلام واضح. كمّل وارفع صوتك.' } : r)
    } catch (e) {
      setTold({ error: explain(e) })
    }
    setBusy(false)
  }
  return (
    <div className="retell">
      <p>
        {n === 0 && 'احكِ وش صار بالإنجليزي في 40 ثانية. اربط كلامك باثنين من هذي:'}
        {n === 1 && 'نفس السالفة في 30 ثانية. احذف الزايد واربط أكثر:'}
        {n === 2 && 'آخر مرة، 20 ثانية بس. مين، وش صار، وش يضحك:'}
        {n === 3 && 'خلصت. اسمع أول مرة وآخر مرة، والفرق يبان لك.'}
      </p>
      {n < 3 ? (
        <>
          <p className="starters" dir="ltr" lang="en">{starters.map((x) => <span key={x}>{x}</span>)}</p>
          <Recorder key={n} count limit={ROUNDS[n]} label={['احكِ المشهد', 'أسرع: 30 ثانية', 'أسرع: 20 ثانية'][n]} onDone={done} onStart={onStart} disabled={busy} />
        </>
      ) : (
        <button className="btn ghost" onClick={async () => {
          onStart()
          await playBlob(takes[0])
          await playBlob(takes[2])
        }}>اسمع الأولى ثم الأخيرة</button>
      )}
      {busy && <p className="quiet" role="status">يسمعك…</p>}
      {told?.error && <p className="error" role="alert">{told.error}</p>}
      {told?.natural && (
        <div className="verdict ok" role="status">
          <p>{told.fix}</p>
          <button className="natural" dir="ltr" lang="en" onClick={() => say(told.natural)}>{told.natural}</button>
          <p className="quiet">هذا كلامك بس بشكل طبيعي. اضغط واسمعه، وخذ منه للمرة الجاية.</p>
        </div>
      )}
    </div>
  )
}

function Shadow({ p, n, total, player, ai, onNext }) {
  const [tries, setTries] = useState(0)
  const [mine, setMine] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const run = useRef(0)
  const text = plain(p.en)
  const hear = (rate) => player.current.play(p.start - 0.3, p.end + 0.3, rate)
  const compare = async (blob) => {
    await hear(1)
    await playBlob(blob)
  }
  const done = async (blob, wav) => {
    const id = ++run.current
    setResult(null)
    if (wav.silent) return setResult({ silent: true })
    setMine(blob)
    setTries((t) => t + 1)
    const judged = ai.voice
      ? call('assess', { audio: wav.base64, text }).catch((e) => ({ error: explain(e) }))
      : Promise.resolve({ self: true })
    setBusy(true)
    const r = await judged
    if (id !== run.current) return
    setBusy(false)
    setResult(r)
    compare(blob)
  }
  useEffect(() => () => void run.current++, [])

  const free = !ai.voice || result?.error || result?.close || tries >= 3
  return (
    <section className="work">
      <Caption en={p.en} />
      <p className="meaning">{p.ar}</p>
      <Verdict r={result} busy={busy} tries={tries} />
      <dl className="notes">
        <div><dt>تنسمع كذا</dt><dd dir="ltr" lang="en">{p.sound}</dd></div>
        <div><dt>بدل الرسمي</dt><dd dir="ltr" lang="en"><s>{p.formal}</s></dd></div>
      </dl>
      <p>{p.tip}</p>
      <Timing p={p} player={player} />
      <div className="dock">
        <div className="row even">
          <button className="btn ghost" onClick={() => hear(1)}>اسمعها</button>
          <button className="btn ghost" onClick={() => hear(0.75)}>أبطأ</button>
          <button className="btn ghost" onClick={() => compare(mine)} disabled={!mine}>قارن</button>
        </div>
        <Recorder onDone={done} onStart={() => player.current?.pause()} label={tries ? 'مرة ثانية' : 'قلها مثله'} disabled={busy} />
        {tries > 0 && (
          <button className="btn big" onClick={onNext} disabled={!free || busy}>
            {n < total ? `الجملة ${n + 1} من ${total}` : 'بدّلها على يومك'}
          </button>
        )}
      </div>
    </section>
  )
}

function Verdict({ r, busy, tries }) {
  if (busy) return <p className="quiet" role="status">يسمعك…</p>
  if (!r) return null
  if (r.silent) return <p className="error" role="alert">ما انسمع شي. قرّب من المايك وسجّل مرة ثانية.</p>
  if (r.error) return <p className="error" role="alert">{r.error} تقدر تكمّل وتقارن بنفسك.</p>
  if (r.self) return <p role="status">اسمع الشخصية ثم صوتك. ركّز على وين يضغط، مو على كل حرف.</p>
  const weak = r.weak?.length > 0 && <span dir="ltr" lang="en">{r.weak.join(', ')}</span>
  return (
    <div className={`verdict ${r.close ? 'ok' : ''}`} role="status">
      <strong>{r.close ? 'قريب، كمّل.' : tries >= 3 ? 'مو مضبوطة للحين. كمّل، وبترجع لك في المراجعة.' : 'لسه. مرة ثانية.'}</strong>
      {weak && <p>اشتغل على: {weak}</p>}
      {r.rhythm != null && r.rhythm < 60 && <p>كلامك على وتيرة وحدة. ارفع صوتك عند الكلمات الصفراء وخفف الباقي.</p>}
      {r.tip && <p>{r.tip}</p>}
    </div>
  )
}

function Timing({ p, player }) {
  const save = (start, end) => setTiming(p.key, { start: Math.max(0, start), end: Math.max(start + 0.5, end) })
  const nudge = (d) => {
    save(p.start + d, p.end + d)
    player.current.play(p.start + d - 0.3, p.end + d + 0.3)
  }
  return (
    <details>
      <summary>المقطع ما يبدأ عند الجملة؟</summary>
      <p className="quiet">قدّم أو أخّر لين تسمع الجملة كاملة. ينحفظ لحاله.</p>
      <div className="row even">
        <button className="btn ghost" onClick={() => nudge(-1)}>قبل بثانية</button>
        <button className="btn ghost" onClick={() => nudge(1)}>بعد بثانية</button>
        <button className="btn ghost" onClick={() => {
          save(p.start, p.end + 0.5)
          player.current.play(p.start - 0.3, p.end + 0.8)
        }}>أطول شوي</button>
      </div>
    </details>
  )
}

function Before({ p, n, total, player, onNext }) {
  const [phase, setPhase] = useState('cue')
  const [mine, setMine] = useState(null)
  const lead = async () => {
    setPhase('lead')
    await player.current.play(p.start - 8, p.start - 0.4)
    setPhase((x) => (x === 'lead' ? 'turn' : x))
  }
  const reveal = async (blob) => {
    setMine(blob)
    setPhase('shown')
    await player.current.play(p.start - 0.3, p.end + 0.3)
  }
  const rate = (g) => {
    grade(p.key, g)
    onNext()
  }
  return (
    <section className="work">
      <h2>{phase === 'turn' ? 'دورك، قلها' : phase === 'shown' ? 'كذا قالها' : `قلها قبل الشخصية، ${n} من ${total}`}</h2>
      <p>{p.cue}</p>
      {phase !== 'shown' && <p className="meaning">{p.ar}</p>}
      <Caption en={p.en} hidden={phase !== 'shown'} />
      <div className="dock">
        {phase === 'cue' && <button className="btn big" onClick={lead}>شغّل، ويوقف عند دورك</button>}
        {phase === 'lead' && <button className="btn big" onClick={() => (player.current.pause(), setPhase('turn'))}>جاهز أقولها</button>}
        {phase === 'turn' && <Recorder auto onDone={reveal} label="سجّل" />}
        {phase === 'shown' && (
          <>
            <button className="btn ghost" onClick={async () => {
              await player.current.play(p.start - 0.3, p.end + 0.3)
              if (mine) await playBlob(mine)
            }}>اسمعه واسمع نفسك</button>
            <div className="row even">
              <button className="btn" onClick={() => rate('miss')}>ما طلعت</button>
              <button className="btn" onClick={() => rate('hard')}>طلعت بصعوبة</button>
              <button className="btn" onClick={() => rate('easy')}>طلعت على طول</button>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

function Live({ lesson, ai, onNext }) {
  const [phase, setPhase] = useState('ready')
  const [turns, setTurns] = useState([])
  const [text, setText] = useState(false)
  const [error, setError] = useState(null)
  const [report, setReport] = useState(null)
  const [solo, setSolo] = useState(null)
  const [secs, setSecs] = useState(0)
  const session = useRef(null)
  const alive = useRef(true)
  const [old] = useState(() => oldLines(lesson))
  const phrases = lesson.phrases.map((p) => plain(p.en))
  const targets = [...phrases, ...old]
  const mine = turns.filter((t) => t.who === 'me').map((t) => t.text)
  const hits = targets.map((p, i) => !!report?.used?.[i] || mine.some((t) => saidIt(p, t)))

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      session.current?.stop()
    }
  }, [])
  useEffect(() => {
    if (phase !== 'on') return
    const t = setInterval(() => setSecs((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [phase])
  useEffect(() => {
    if (phase === 'on' && secs >= 420) end()
  }, [secs])

  const judge = async (list) => {
    if (!alive.current) return
    setError(null)
    if (!list.some((t) => t.who === 'me')) {
      setPhase('ready')
      setError('المكالمة انتهت قبل ما تتكلم. جرّب مرة ثانية.')
      return
    }
    setPhase('judge')
    try {
      setReport(await call('review', { transcript: list, phrases: targets }))
    } catch (e) {
      setError(explain(e))
    }
    setPhase('report')
  }
  const end = () => session.current && judge(session.current.stop())
  const begin = async () => {
    setError(null)
    setTurns([])
    setSecs(0)
    setPhase('connect')
    try {
      const c = await startCall({ scene: lesson.scene, phrases, old, onTurns: setTurns, onEnd: judge })
      if (!alive.current) return c.stop()
      session.current = c
      setPhase('on')
    } catch (e) {
      setError(explain(e))
      setPhase('ready')
    }
  }

  const live = phase === 'on' || phase === 'report'
  const list = (
    <ul className="targets">
      {targets.map((p, i) => (
        <li key={p} className={live ? (hits[i] ? 'hit' : 'off') : ''}>
          <span dir="ltr" lang="en">{p}</span>
          <small>{live && hits[i] ? 'قلتها' : i >= phrases.length ? 'من مشهد سابق' : ''}</small>
        </li>
      ))}
    </ul>
  )

  if (phase === 'judge') return <section className="work"><p role="status">يراجع كلامك…</p></section>
  if (phase === 'report')
    return (
      <section className="work">
        <h2>كيف طلع كلامك</h2>
        {list}
        {error && <p className="error" role="alert">{error}</p>}
        {report && (
          <>
            {report.rewrites.length > 0 && (
              <ul className="rewrites">
                {report.rewrites.map((r, i) => (
                  <li key={i}>
                    <s dir="ltr" lang="en">{r.said}</s>
                    <button dir="ltr" lang="en" onClick={() => say(r.natural)}>{r.natural}</button>
                    <p>{r.why}</p>
                  </li>
                ))}
              </ul>
            )}
            <p>{report.next}</p>
          </>
        )}
        <div className="dock">
          <button className="btn ghost" onClick={() => (setReport(null), begin())}>عِد المشهد</button>
          <button className="btn big" onClick={onNext}>خلصت</button>
        </div>
      </section>
    )

  return (
    <section className="work">
      <h2>الحين المشهد لك</h2>
      <p>{lesson.scene.ar}</p>
      {phase !== 'on' && <p className="quiet">دخّل هالجمل بكلامك. كل جملة تقولها تنوّر:</p>}
      {list}
      {error && <p className="error" role="alert">{error}</p>}
      {phase === 'on' && text && (
        <div className="turns" dir="ltr" lang="en">
          {turns.slice(-4).map((t, i) => <p key={i} className={t.who}>{t.text}</p>)}
        </div>
      )}
      {!ai.gemini && (
        <p className="quiet">
          المحادثة الحية تشتغل بعد ما تضيف مفتاح Gemini. إلى ذاك الوقت مثّل المشهد لحالك دقيقة، واسمع نفسك.
        </p>
      )}
      <div className="dock">
        {phase === 'on' ? (
          <>
            <p className="clock" dir="ltr">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</p>
            <button className="btn ghost" onClick={() => setText(!text)}>{text ? 'اخفِ النص' : 'اعرض النص'}</button>
            <button className="btn big stop" onClick={end}>أنهِ المشهد</button>
          </>
        ) : ai.gemini ? (
          <>
            <button className="btn big" onClick={begin} disabled={phase === 'connect'}>
              {phase === 'connect' ? 'يتصل…' : 'ابدأ الكلام'}
            </button>
            <p className="quiet">السماعة أفضل، عشان ما يسمع نفسه. هو يبدأ.</p>
            <button className="link" onClick={onNext}>خلّها مرة ثانية</button>
          </>
        ) : (
          <>
            <Recorder limit={90} label="مثّل لحالك" onDone={(b) => (setSolo(b), playBlob(b))} />
            {solo && <button className="btn ghost" onClick={() => playBlob(solo)}>اسمع نفسك</button>}
            <button className="btn big" onClick={onNext}>خلصت</button>
          </>
        )}
      </div>
    </section>
  )
}

function Done({ lesson, onExit }) {
  const [pick, setPick] = useState(null)
  return (
    <main className="page session">
      <section className="work done">
        <h1>خلص المشهد</h1>
        <p>اختر جملة وحدة تقولها اليوم أو بكرة لأحد، بمكالمة أو برسالة أو في لعبة.</p>
        <ul className="picks">
          {lesson.phrases.map((p, i) => (
            <li key={p.key}>
              <button aria-pressed={pick === i} onClick={() => (setPick(i), say(plain(p.en)))}>
                <Caption en={p.en} />
              </button>
            </li>
          ))}
        </ul>
        {pick !== null && <p className="quiet" role="status">إذا قلتها، علّم عليها في الصفحة الرئيسية.</p>}
        <div className="dock"><button className="btn big" onClick={onExit}>للرئيسية</button></div>
      </section>
    </main>
  )
}
