import { useEffect, useRef, useState } from 'react'
import { call, explain } from './api.js'
import { audioCtx, play, toWav } from './audio.js'
import { startCall } from './live.js'
import { diff, finish, grade, plain, saidIt, set, setTiming, useStore } from './store.js'
import Player from './Player.jsx'
import { Caption, Mic } from './ui.jsx'

const ACTS = { watch: 'شف', copy: 'قلّد', turn: 'دورك', write: 'اكتب', tell: 'احكِ' }

export default function Session({ lesson, items, color, ai, onExit }) {
  const { cc } = useStore()
  const acts = lesson ? Object.keys(ACTS) : ['turn']
  const [act, setAct] = useState(acts[0])
  const [over, setOver] = useState(false)
  const [time, setTime] = useState(0)
  const [ready, setReady] = useState(false)
  const player = useRef(null)
  const list = lesson ? lesson.phrases.map((phrase) => ({ phrase, lesson })) : items

  const go = (next) => {
    player.current?.pause()
    setAct(next)
  }
  const advance = () => {
    const n = acts[acts.indexOf(act) + 1]
    if (n) return go(n)
    player.current?.pause()
    finish(lesson?.id)
    setOver(true)
  }
  useEffect(() => void window.scrollTo(0, 0), [act, over])

  const shared = { lesson, list, player, ready, ai, onNext: advance }
  return (
    <main className="stage" style={{ '--c': color }}>
      <header className="bar">
        <button onClick={onExit}>رجوع</button>
        {lesson && (
          <nav aria-label="خطوات المشهد">
            {acts.map((a) => (
              <button key={a} aria-current={a === act && !over ? 'step' : undefined} onClick={() => (setOver(false), go(a))}>{ACTS[a]}</button>
            ))}
          </nav>
        )}
      </header>
      <Player ref={player} first={{ videoId: list[0].lesson.videoId, start: lesson ? lesson.start : list[0].phrase.start - 8 }} cc={cc && act === 'watch' && !over} onTime={setTime} onReady={() => setReady(true)} />
      <div className="act">
        {over ? (
          <Done lesson={lesson} list={list} player={player} onExit={onExit} />
        ) : act === 'watch' ? (
          <Watch {...shared} time={time} cc={cc} />
        ) : act === 'copy' ? (
          <Copy {...shared} />
        ) : act === 'turn' ? (
          <Turn {...shared} />
        ) : act === 'write' ? (
          <Write {...shared} />
        ) : (
          <Tell {...shared} />
        )}
      </div>
    </main>
  )
}

const clip = ({ phrase, lesson }, rate) => ({ id: lesson.videoId, from: phrase.start - 0.25, to: phrase.end + 0.35, rate })

function Watch({ lesson, player, ready, time, cc, onNext }) {
  const [state, setState] = useState('idle')
  const now = [...lesson.phrases].reverse().find((p) => time >= p.start - 0.3 && time <= lesson.end + 1)
  const start = async () => {
    audioCtx()
    setState('on')
    const ok = await player.current.play({ id: lesson.videoId, from: lesson.start, to: lesson.end })
    if (ok) setState('done')
  }
  if (state === 'done')
    return (
      <>
        <h2>هذي جمل المشهد. اضغط أي وحدة واسمعها.</h2>
        <ul className="lines">
          {lesson.phrases.map((p) => (
            <li key={p.key}>
              <button onClick={() => player.current.play(clip({ phrase: p, lesson }))}>
                <Caption en={p.en} small />
                <span>{p.ar}</span>
              </button>
            </li>
          ))}
        </ul>
        <footer>
          <button className="btn" onClick={onNext}>قلّدهم</button>
          <button className="btn line" onClick={start}>شف المشهد مرة ثانية</button>
        </footer>
      </>
    )
  return (
    <>
      {state === 'on' && now ? (
        <div className="pop" key={now.key}>
          <Caption en={now.en} />
          <p className="ar">{now.ar}</p>
        </div>
      ) : (
        <>
          <h1>{lesson.title}</h1>
          <p className="lead">{lesson.before}</p>
        </>
      )}
      <footer>
        {state === 'idle' ? (
          <button className="btn" onClick={start} disabled={!ready}>{ready ? 'شغّل المشهد' : 'يفتح المقطع…'}</button>
        ) : (
          <button className="btn line" onClick={() => (player.current.pause(), setState('done'))}>عطني الجمل</button>
        )}
        <label className="check"><input type="checkbox" checked={cc} onChange={(e) => set(() => ({ cc: e.target.checked }))} /> كلام المشهد مكتوب على الفيديو</label>
      </footer>
    </>
  )
}

function Copy({ list, player, ai, onNext }) {
  const [i, setI] = useState(0)
  const item = list[i]
  const p = item.phrase
  const [mine, setMine] = useState(null)
  const [busy, setBusy] = useState(false)
  const [verdict, setVerdict] = useState(null)
  const run = useRef(0)

  useEffect(() => {
    run.current++
    setMine(null)
    setVerdict(null)
    setBusy(false)
    player.current?.play(clip(item))
    return () => void run.current++
  }, [i])

  const both = async (take, id = run.current) => {
    setBusy(true)
    await player.current.play(clip(item))
    if (id === run.current) await play(take)
    if (id === run.current) setBusy(false)
  }
  const done = async (take) => {
    const id = ++run.current
    setMine(take)
    setVerdict(null)
    if (ai.voice)
      toWav(take)
        .then((audio) => call('assess', { audio, text: plain(p.en) }))
        .then((r) => id === run.current && setVerdict(r))
        .catch((e) => id === run.current && setVerdict({ tip: explain(e) }))
    both(take, id)
  }
  return (
    <>
      <Dots n={list.length} i={i} />
      <Caption en={p.en} />
      <p className="ar">{p.ar}</p>
      {verdict ? (
        <p className="note"><b>{verdict.close ? 'قريب. ' : verdict.close === false ? 'لسه. ' : ''}</b>{verdict.tip || (verdict.weak?.length > 0 && <>اشتغل على: <bdi lang="en">{verdict.weak.join(', ')}</bdi></>)}</p>
      ) : (
        <p className="note">{p.tip}</p>
      )}
      <Shift item={item} player={player} />
      <footer>
        <div className="trio">
          <button className="btn line" onClick={() => player.current.play(clip(item))}>اسمعه</button>
          <Mic max={8} onStart={() => player.current.pause()} onDone={done} disabled={busy} label={busy ? 'اسمعه، ثم اسمعك' : mine ? 'مرة ثانية' : 'قلها مثله'} />
          <button className="btn line" onClick={() => player.current.play(clip(item, 0.75))}>أبطأ</button>
        </div>
        {mine && <button className="btn line" disabled={busy} onClick={() => both(mine)}>قارن صوتك بصوته</button>}
        <button className="btn" onClick={() => (i + 1 < list.length ? setI(i + 1) : onNext())}>{i + 1 < list.length ? 'اللي بعدها' : 'خذ دوره في المشهد'}</button>
      </footer>
    </>
  )
}

function Shift({ item, player }) {
  const p = item.phrase
  const move = (a, b) => {
    const t = { start: Math.max(0, p.start + a), end: p.end + b }
    setTiming(p.key, t)
    player.current.play(clip({ ...item, phrase: t }))
  }
  return (
    <details>
      <summary>الجملة مقطوعة؟</summary>
      <div className="row">
        <button className="btn line" onClick={() => move(-0.5, 0)}>ابدأ قبل</button>
        <button className="btn line" onClick={() => move(0, 0.5)}>أطول</button>
      </div>
    </details>
  )
}

function Turn({ list, player, ready, onNext }) {
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState('idle')
  const [mine, setMine] = useState(null)
  const [missed, setMissed] = useState(() => new Set())
  const item = list[i]
  const p = item?.phrase
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => void (alive.current = false)
  }, [])

  const lead = async (n) => {
    const { phrase, lesson } = list[n]
    const prev = n > 0 && list[n - 1].lesson.id === lesson.id ? list[n - 1].phrase.end : 0
    setI(n)
    setMine(null)
    setPhase('lead')
    const to = phrase.start - 0.12
    const from = Math.max(prev + 0.1, lesson.start, phrase.start - 9)
    if (to - from > 0.5) await player.current.play({ id: lesson.videoId, from, to })
    if (alive.current) setPhase('mine')
  }
  const said = async (take) => {
    setMine(take)
    setPhase('theirs')
    await player.current.play(clip(item))
    if (alive.current) setPhase('shown')
  }
  const next = (ok) => {
    const m = new Set(missed)
    ok ? m.delete(p.key) : m.add(p.key)
    setMissed(m)
    if (i + 1 < list.length) return lead(i + 1)
    grade(list.map((x) => x.phrase.key), m)
    onNext()
  }

  if (phase === 'idle')
    return (
      <>
        <h2>الحين أنت داخل المشهد</h2>
        <p className="lead">المشهد يمشي، ويوقف قبل كل جملة. قلها أنت، وبعدها يكمّل وتسمعه يقولها.</p>
        <footer><button className="btn" disabled={!ready} onClick={() => (audioCtx(), lead(0))}>{ready ? 'أكشن' : 'يفتح المقطع…'}</button></footer>
      </>
    )
  const reveal = phase === 'theirs' || phase === 'shown'
  return (
    <>
      <Dots n={list.length} i={i} />
      {reveal ? <Caption en={p.en} /> : <p className="cue">{p.cue}</p>}
      <p className="ar">{p.ar}</p>
      <footer>
        {phase === 'lead' && <button className="btn line" onClick={() => (player.current.pause(), setPhase('mine'))}>جاهز، أقولها</button>}
        {phase === 'mine' && (
          <>
            <Mic auto key={i} max={8} label="دورك" onDone={said} />
            <button className="btn line" onClick={() => said(null)}>ما أذكرها، سمّعني</button>
          </>
        )}
        {phase === 'shown' && (
          <>
            {mine && <button className="btn line" onClick={() => play(mine)}>اسمع نفسك</button>}
            <div className="row">
              <button className="btn line" onClick={() => next(false)}>ما ضبطت</button>
              <button className="btn" onClick={() => next(true)}>ضبطت</button>
            </div>
          </>
        )}
      </footer>
    </>
  )
}

function Write({ list, player, onNext }) {
  const [picks] = useState(() => [...list].sort((a, b) => plain(b.phrase.en).length - plain(a.phrase.en).length).slice(0, 3))
  const [i, setI] = useState(0)
  const [text, setText] = useState('')
  const [marks, setMarks] = useState(null)
  const item = picks[i]
  const hear = () => player.current.play(clip(item))
  useEffect(() => void hear(), [i])
  const perfect = marks?.every(([, k]) => !k)
  const next = () => {
    setMarks(null)
    setText('')
    i + 1 < picks.length ? setI(i + 1) : onNext()
  }
  return (
    <form className="act" onSubmit={(e) => (e.preventDefault(), marks ? next() : text.trim() && setMarks(diff(text, item.phrase.en)))}>
      <Dots n={picks.length} i={i} />
      <h2>{marks ? (perfect ? 'صح كلها' : 'الأصفر ناقصك، والمشطوب زايد أو غلط') : 'اسمعه واكتب اللي قاله'}</h2>
      {marks ? (
        <p className="marks" dir="ltr" lang="en">
          {marks.map(([w, k], n) => (k === 'add' ? <ins key={n}>{w}</ins> : k === 'cut' ? <del key={n}>{w}</del> : <span key={n}>{w}</span>))}
        </p>
      ) : (
        <textarea
          dir="ltr" lang="en" rows="2" aria-label="اكتب الجملة" value={text} onChange={(e) => setText(e.target.value)}
          autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), e.currentTarget.form.requestSubmit())}
        />
      )}
      <footer>
        <div className="row">
          <button type="button" className="btn line" onClick={hear}>اسمعه</button>
          <button type="button" className="btn line" onClick={() => player.current.play(clip(item, 0.75))}>أبطأ</button>
        </div>
        <button className="btn" disabled={!marks && !text.trim()}>{marks ? 'كمّل' : 'تأكد'}</button>
      </footer>
    </form>
  )
}

const LINKS = ['So…', 'And then…', 'The thing is…', 'It turned out…', 'Anyway…']

function Tell({ lesson, player, ai, onNext }) {
  const [take, setTake] = useState(null)
  const [first, setFirst] = useState(null)
  const [told, setTold] = useState(null)
  const [busy, setBusy] = useState(false)
  const done = async (t) => {
    setTake(t)
    if (!first) setFirst(t)
    if (!ai.gemini) return play(t)
    setBusy(true)
    try {
      setTold(await call('retell', { audio: await toWav(t), before: lesson.before }))
    } catch (e) {
      setTold({ fix: explain(e) })
    }
    setBusy(false)
  }
  return (
    <>
      <h2>{take ? 'مرة ثانية، أقصر وأسرع' : 'احكِ لصاحبك وش صار'}</h2>
      <p className="lead">مين كان، وش صار، ووش اللي يضحك. اربط كلامك بهذي:</p>
      <p className="links" dir="ltr" lang="en">{LINKS.map((x) => <span key={x}>{x}</span>)}</p>
      {busy && <p className="note" role="status">يسمعك…</p>}
      {told && !busy && (
        <div className="note">
          <p>{told.fix}</p>
          {told.natural && <p dir="ltr" lang="en"><b>{told.natural}</b></p>}
        </div>
      )}
      {ai.gemini && <Call lesson={lesson} player={player} />}
      <footer>
        <Mic key={take ? 2 : 1} max={take ? 25 : 40} quiet={3} label={take ? '25 ثانية' : '40 ثانية'} onStart={() => player.current.pause()} onDone={done} disabled={busy} />
        {take && <button className="btn line" onClick={async () => (first !== take && (await play(first)), play(take))}>{first !== take ? 'اسمع الأولى ثم الأخيرة' : 'اسمع نفسك'}</button>}
        <button className="btn" onClick={onNext}>خلصت المشهد</button>
      </footer>
    </>
  )
}

function Call({ lesson, player }) {
  const [state, setState] = useState('idle')
  const [turns, setTurns] = useState([])
  const [report, setReport] = useState(null)
  const [error, setError] = useState(null)
  const session = useRef(null)
  const phrases = lesson.phrases.map((p) => plain(p.en))
  const mine = turns.filter((t) => t.who === 'me').map((t) => t.text)
  useEffect(() => () => session.current?.stop(), [])

  const judge = async (list) => {
    session.current = null
    if (!list.some((t) => t.who === 'me')) return setState('idle')
    setState('judge')
    try {
      setReport(await call('review', { transcript: list, phrases }))
    } catch (e) {
      setError(explain(e))
    }
    setState('idle')
  }
  const begin = async () => {
    player.current.pause()
    setError(null)
    setReport(null)
    setTurns([])
    setState('wait')
    try {
      session.current = await startCall({
        scene: {
          role: 'A close, funny friend who has seen the episode and argues about what the characters did',
          place: 'A phone call in the evening',
          goal: `Talk about this scene and about similar things from his own life. Scene, in Arabic: ${lesson.before}`,
          voice: 'Puck',
        },
        phrases,
        old: [],
        onTurns: setTurns,
        onEnd: judge,
      })
      setState('on')
    } catch (e) {
      setError(explain(e))
      setState('idle')
    }
  }
  return (
    <section className="call">
      {state === 'on' ? (
        <>
          <ul>{phrases.map((p) => <li key={p} className={mine.some((t) => saidIt(p, t)) ? 'hit' : ''} dir="ltr" lang="en">{p}</li>)}</ul>
          <button className="btn red" onClick={() => judge(session.current.stop())}>أنهِ المكالمة</button>
        </>
      ) : (
        <button className="btn line" onClick={begin} disabled={state !== 'idle'}>{state === 'wait' ? 'يتصل…' : state === 'judge' ? 'يراجع كلامك…' : 'كلّم أحد عن المشهد'}</button>
      )}
      {error && <p className="note">{error}</p>}
      {report?.rewrites.map((r, n) => (
        <div className="note" key={n}><s dir="ltr" lang="en">{r.said}</s><p dir="ltr" lang="en"><b>{r.natural}</b></p><p>{r.why}</p></div>
      ))}
    </section>
  )
}

const Dots = ({ n, i }) => (
  <p className="dots" aria-label={`${i + 1} من ${n}`}>{Array.from({ length: n }, (_, k) => <i key={k} className={k < i ? 'past' : k === i ? 'now' : ''} />)}</p>
)

function Done({ lesson, list, player, onExit }) {
  return (
    <>
      <h1>{lesson ? 'خلص المشهد' : 'خلصت المراجعة'}</h1>
      <p className="lead">استخدم وحدة منها اليوم مع أي أحد. اضغطها واسمعها منه آخر مرة.</p>
      <ul className="lines">
        {list.map((x) => (
          <li key={x.phrase.key}><button onClick={() => player.current.play(clip(x))}><Caption en={x.phrase.en} small /></button></li>
        ))}
      </ul>
      <footer><button className="btn" onClick={onExit}>للرئيسية</button></footer>
    </>
  )
}
