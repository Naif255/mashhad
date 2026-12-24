import { useEffect, useRef, useState } from 'react'
import { call, explain } from './api.js'
import { audioCtx, hush, join, play, toWav } from './audio.js'
import { check, facts, warm } from './ear.js'
import { linkWords } from './extra.js'
import { makeCoach, startCall } from './live.js'
import { finish, get, grade, note, plain, remember, saidIt, set, setTiming, useStore } from './store.js'
import Player from './Player.jsx'
import { Caption, Mic } from './ui.jsx'

const ACTS = { watch: 'شف', copy: 'قلّد', turn: 'دورك', link: 'اربط', chat: 'سولف' }

export default function Session({ lesson, items, color, ai, onExit }) {
  const { cc } = useStore()
  const acts = lesson ? Object.keys(ACTS).filter((a) => (a === 'link' ? lesson.links.length : a !== 'chat' || ai.gemini)) : ['turn']
  const [act, setAct] = useState(acts[0])
  const [over, setOver] = useState(false)
  const [time, setTime] = useState(0)
  const [ready, setReady] = useState(false)
  const player = useRef(null)
  const list = lesson ? lesson.phrases.map((phrase) => ({ phrase, lesson })) : items

  const coach = useCoach(lesson, list, ai)
  const quiet = () => {
    hush()
    coach.hush()
    player.current?.pause()
    player.current?.mute(false)
  }
  const go = (next) => {
    quiet()
    setAct(next)
  }
  const advance = () => {
    const n = acts[acts.indexOf(act) + 1]
    if (n) return go(n)
    quiet()
    finish(lesson?.id)
    setOver(true)
  }
  useEffect(() => void window.scrollTo(0, 0), [act, over])

  const shared = { lesson, list, player, ready, ai, coach, onNext: advance }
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
        ) : act === 'link' ? (
          <Link {...shared} />
        ) : (
          <Call {...shared} />
        )}
      </div>
    </main>
  )
}

function useCoach(lesson, list, ai) {
  const [state, setState] = useState({ now: 'idle', text: '' })
  const line = useRef(null)
  const turn = useRef(0)
  const open = () =>
    (line.current ||= makeCoach({
      before: (lesson || list[0].lesson).before,
      phrases: list.map((x) => plain(x.phrase.en)),
      links: lesson?.links.map(full) || [],
      notes: get().notes,
    }))
  const close = () => {
    turn.current++
    line.current?.close()
    line.current = null
  }
  useEffect(() => close, [])
  const hushed = () => {
    turn.current++
    line.current?.hush()
    setState({ now: 'idle', text: '' })
  }
  return {
    ...state,
    on: ai.gemini,
    warm: () => ai.gemini && (warm().catch(() => {}), open().warm()),
    hush: hushed,
    close: () => (close(), setState({ now: 'idle', text: '' })),
    async hear(take, label, backup) {
      const id = ++turn.current
      const live = () => id === turn.current
      setState({ now: take ? 'listen' : 'think', text: '' })
      try {
        const text = await open().hear(take, label, (text) => live() && setState({ now: 'talk', text }))
        if (!live()) return
        setState({ now: 'idle', text })
        if (label.startsWith('LINE') && text) note(text)
      } catch (e) {
        if (!live()) return
        const text = await (backup ? backup().catch(explain) : explain(e))
        if (live()) setState({ now: 'idle', text })
      }
    },
  }
}

function Coach({ coach }) {
  if (coach.now === 'idle' && !coach.text) return null
  return (
    <div className={`coach ${coach.now}`} role="status">
      <b>المدرب</b>
      <p dir="auto">{coach.text || (coach.now === 'think' ? 'يفكر بسؤال…' : 'يسمع تسجيلك…')}</p>
    </div>
  )
}

const clip = ({ phrase, lesson }, rate) => ({ id: lesson.videoId, from: phrase.start - 0.25, to: phrase.end + 0.35, rate })

function Watch({ lesson, player, ready, time, cc, coach, onNext }) {
  const [state, setState] = useState('idle')
  const [heard, setHeard] = useState(null)
  const spot = useRef(0)
  const run = useRef(0)
  const asked = useRef(false)
  const now = [...lesson.phrases].reverse().find((p) => time >= p.start - 0.3 && time <= lesson.end + 1)
  useEffect(() => () => void run.current++, [])

  const roll = async (from) => {
    const id = ++run.current
    hush()
    coach.hush()
    setHeard(null)
    setState('on')
    const ok = await player.current.play({ id: lesson.videoId, from, to: lesson.end })
    if (ok && id === run.current) end()
  }
  const start = () => {
    audioCtx()
    coach.warm()
    roll(lesson.start)
  }
  const end = () => {
    run.current++
    player.current.pause()
    setState('done')
    if (!coach.on || asked.current) return
    asked.current = true
    coach.hear(null, 'ASK:')
  }
  const again = () => player.current.play({ id: lesson.videoId, from: Math.max(lesson.start, spot.current - 5), to: spot.current + 0.4, rate: 0.75 })
  const what = async () => {
    const id = ++run.current
    spot.current = time
    setHeard(null)
    setState('what')
    again()
    const r = await call('heard', { videoId: lesson.videoId, at: spot.current, before: lesson.before }).catch((e) => ({ error: explain(e) }))
    if (id === run.current) setHeard(r)
  }

  if (state === 'done')
    return (
      <>
        {coach.on && <Coach coach={coach} />}
        <h2>{coach.on ? 'جمل المشهد' : 'هذي جمل المشهد. اضغط أي وحدة واسمعها.'}</h2>
        <ul className="lines">
          {lesson.phrases.map((p) => (
            <li key={p.key}>
              <button onClick={() => (coach.hush(), player.current.play(clip({ phrase: p, lesson })))}>
                <Caption en={p.en} small />
                <span>{p.ar}</span>
              </button>
            </li>
          ))}
        </ul>
        <footer>
          {coach.on && <Mic max={25} quiet={2} label="رد عليه بالإنجليزي" onStart={() => (coach.hush(), player.current.pause())} onDone={(take) => coach.hear(take, 'ANSWER:')} />}
          <div className="row">
            <button className="btn line" onClick={start}>شفه مرة ثانية</button>
            <button className="btn" onClick={onNext}>قلّدهم</button>
          </div>
        </footer>
      </>
    )
  if (state === 'what')
    return (
      <>
        <h2>هذا اللي فاتك</h2>
        {heard?.error ? (
          <p className="note">{heard.error}</p>
        ) : heard ? (
          <>
            <p className="caption line" dir="ltr" lang="en"><span>{heard.en}</span></p>
            <p className="ar">{heard.ar}</p>
            <Info p={{ say: heard.say, hard: heard.hard.map((h) => [h.en, h.ar]), tip: heard.why }} />
          </>
        ) : (
          <p className="lead" role="status">اسمعها أبطأ، والشرح جاي…</p>
        )}
        <footer>
          <div className="row">
            <button className="btn line" onClick={again}>اسمعها أبطأ</button>
            <button className="btn" onClick={() => roll(Math.max(lesson.start, spot.current - 1.5))}>كمّل المشهد</button>
          </div>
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
          <>
            {coach.on && <button className="btn" onClick={what}>وش قال؟</button>}
            <button className="btn line" onClick={end}>عطني الجمل</button>
          </>
        )}
        <label className="check"><input type="checkbox" checked={cc} onChange={(e) => set(() => ({ cc: e.target.checked }))} /> كلام المشهد مكتوب على الفيديو</label>
      </footer>
    </>
  )
}

function Copy({ list, player, ai, coach, onNext }) {
  useEffect(() => void (ai.gemini && warm().catch(() => {})), [])
  const [i, setI] = useState(0)
  const item = list[i]
  const p = item.phrase
  const [mine, setMine] = useState(null)
  const [busy, setBusy] = useState(false)
  const run = useRef(0)

  useEffect(() => {
    run.current++
    setMine(null)
    coach.hush()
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
    run.current++
    setMine(take)
    if (!ai.gemini) return both(take)
    const id = run.current
    const r = await check(take, plain(p.en), p.end - p.start).catch(() => null)
    if (id === run.current) coach.hear(take, `LINE: "${plain(p.en)}" ${measured(r)}`, async () => r?.tip || (r ? 'واضحة وسريعة مثله.' : 'ما قدرت أفحصها. جرّب مرة ثانية.'))
  }
  const listen = (rate) => {
    hush()
    coach.hush()
    player.current.play(clip(item, rate))
  }
  return (
    <>
      <Dots n={list.length} i={i} />
      <Caption en={p.en} />
      <p className="ar">{p.ar}</p>
      <Coach coach={coach} />
      {mine && <button className="btn line" disabled={busy} onClick={() => (coach.hush(), both(mine))}>قارن صوتك بصوته</button>}
      <Info p={p} />
      <Shift item={item} player={player} />
      <footer>
        <div className="quad">
          <button className="btn line" onClick={() => listen()}>اسمعه</button>
          <button className="btn line" onClick={() => listen(0.75)}>أبطأ</button>
          <Mic bare={!busy} max={8} onStart={() => (hush(), coach.hush(), player.current.pause())} onDone={done} disabled={busy} label={busy ? 'اسمعه، ثم اسمعك' : mine ? 'مرة ثانية' : 'قلها مثله'} />
          <button className="btn" onClick={() => (i + 1 < list.length ? setI(i + 1) : onNext())}>{i + 1 < list.length ? 'التالي' : 'خذ دورك'}</button>
        </div>
      </footer>
    </>
  )
}

function Info({ p }) {
  return (
    <dl className="info">
      {p.say && <div><dt>تنقال</dt><dd className="say">{p.say}</dd></div>}
      {p.hard.length > 0 && (
        <div>
          <dt>الصعب فيها</dt>
          <dd>{p.hard.map(([en, ar]) => <span className="hard" key={en}><bdi lang="en">{en}</bdi> <b>{ar}</b></span>)}</dd>
        </div>
      )}
      <div><dt>انتبه</dt><dd>{p.tip}</dd></div>
    </dl>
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

const mask = (en) => plain(en).replace(/[A-Za-z']+/g, (w) => w[0] + '_'.repeat(Math.max(0, w.length - 1)))

const measured = (r) => (!r ? 'MEASURED: not available, do not judge his sounds.' : r.close ? 'MEASURED: clean.' : `MEASURED: ${facts(r)}. Tell him: ${r.tip}`)

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function Turn({ lesson, list, player, ready, coach, onNext }) {
  const [i, setI] = useState(0)
  const [n, setN] = useState(0)
  const [phase, setPhase] = useState('idle')
  const [hint, setHint] = useState(0)
  const takes = useRef(new Map())
  const missed = useRef(new Set())
  const run = useRef(0)
  const item = list[i]
  const p = item.phrase
  useEffect(() => () => void run.current++, [])

  const lead = async (k) => {
    const id = ++run.current
    const { phrase, lesson } = list[k]
    setI(k)
    setN(id)
    setHint(0)
    setPhase('lead')
    const from = Math.max(0, phrase.start - 4.5)
    const to = phrase.start - 0.3
    if (to - from > 1) await player.current.play({ id: lesson.videoId, from, to })
    if (id === run.current) setPhase('mine')
  }
  const said = async (take) => {
    const id = ++run.current
    if (take) takes.current.set(p.key, take)
    if (!take || hint > 1) missed.current.add(p.key)
    else missed.current.delete(p.key)
    setPhase('theirs')
    await player.current.play(clip(item))
    await wait(500)
    if (id === run.current) next()
  }
  const next = () => {
    if (i + 1 < list.length) return lead(i + 1)
    run.current++
    player.current.pause()
    grade(list.map((x) => x.phrase.key), missed.current)
    const mine = list.filter((x) => takes.current.has(x.phrase.key))
    if (!mine.length) return onNext()
    setPhase('ready')
    if (coach.on)
      coach.hear(join(mine.map((x) => takes.current.get(x.phrase.key)), 0.6), `SCENE: ${mine.map((x) => `"${plain(x.phrase.en)}"`).join(' ')}`)
  }
  const dub = async () => {
    const id = ++run.current
    const live = () => id === run.current
    coach.hush()
    setPhase('dub')
    let at = Math.max(lesson.start, lesson.phrases[0].start - 5)
    for (const q of lesson.phrases) {
      if (q.start - at > 9) at = q.start - 5
      if (q.start - at > 0.3) await player.current.play({ id: lesson.videoId, from: at, to: q.start })
      if (!live()) return
      const take = takes.current.get(q.key)
      if (take) player.current.mute(true)
      const mine = take && play(take)
      await player.current.play({ id: lesson.videoId, from: q.start, to: q.end })
      await mine
      if (!live()) return
      player.current.mute(false)
      at = q.end
    }
    await player.current.play({ id: lesson.videoId, from: at, to: Math.min(lesson.end, at + 3) })
    if (live()) setPhase('ready')
  }

  if (phase === 'idle')
    return (
      <>
        <h1>{lesson ? 'الحين أنت واحد منهم' : 'قلها قبلهم'}</h1>
        <p className="lead">المشهد يمشي ويوقف عند دورك، والمايك يفتح لحاله. قلها وهو يكمل على طول.</p>
        <footer><button className="btn" disabled={!ready} onClick={() => (audioCtx(), coach.warm(), lead(0))}>{ready ? 'أكشن' : 'يفتح المقطع…'}</button></footer>
      </>
    )
  if (phase === 'ready' || phase === 'dub')
    return (
      <>
        <h1>{phase === 'dub' ? 'هذا صوتك' : lesson ? 'المشهد جاهز بصوتك' : 'خلصت جملك'}</h1>
        {lesson && <p className="lead">{phase === 'dub' ? 'صوت الشخصية يختفي عند كل جملة قلتها، ويطلع صوتك مكانه.' : 'ركّبنا جملك مكان كلام الشخصيات.'}</p>}
        <Coach coach={coach} />
        <footer>
          {lesson && phase === 'ready' && <button className="btn" onClick={dub}>شف المشهد بصوتك</button>}
          <button className={`btn ${lesson ? 'line' : ''}`} onClick={onNext}>كمّل</button>
        </footer>
      </>
    )
  const reveal = phase === 'theirs'
  return (
    <>
      <Dots n={list.length} i={i} />
      <h2>{phase === 'lead' ? 'شف وين وصلوا' : phase === 'mine' ? 'دورك' : 'كذا قالها'}</h2>
      {reveal || hint > 1 ? <Caption en={p.en} /> : <p className="cue">{p.cue}</p>}
      <p className="ar">{p.ar}</p>
      {hint === 1 && !reveal && <p className="mask" dir="ltr" lang="en">{mask(p.en)}</p>}
      {(reveal || hint > 1) && p.say && <p className="ar say">{p.say}</p>}
      <footer>
        {phase === 'lead' && <button className="btn line" onClick={() => (run.current++, player.current.pause(), setPhase('mine'))}>أعرفها، دوري</button>}
        {phase === 'mine' && (
          <>
            <Mic key={n} auto max={8} quiet={0.9} label="اضغط وقلها" onDone={said} />
            <div className="row">
              <button className="btn line" onClick={() => lead(i)}>عِد</button>
              <button className="btn line" disabled={hint > 1} onClick={() => setHint(hint + 1)}>{hint ? 'ورّني' : 'تلميح'}</button>
              <button className="btn line" onClick={() => said(null)}>عدّها</button>
            </div>
          </>
        )}
        {phase === 'theirs' && <button className="btn line" onClick={() => lead(i)}>أعيدها</button>}
      </footer>
    </>
  )
}

function Link({ lesson, player, ai, coach, onNext }) {
  const { links } = lesson
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState(get().linked ? 'mine' : 'how')
  const [mine, setMine] = useState(null)
  const x = links[i]

  const next = () => {
    if (i + 1 < links.length) return setI(i + 1), setPhase('mine')
    setPhase('whole')
  }
  const told = (take) => {
    setMine(take)
    setPhase('story')
    set(() => ({ linked: true }))
    if (!ai.gemini) return play(take)
    coach.hear(take, 'STORY:', async () => {
      const r = await call('retell', { audio: await toWav(take), before: lesson.before })
      return [r.fix, r.natural].filter(Boolean).join(' ')
    })
  }
  const start = () => (hush(), coach.hush(), player.current.pause())
  const tried = (take) => {
    setPhase('shown')
    if (ai.gemini) coach.hear(take, `LINK: "${x.apart?.join(' ') || x.idea}" with "${linkWords(x.stem).map(([w]) => w).join(' ... ')}". One good answer: "${full(x)}"`)
  }

  if (phase === 'how')
    return (
      <>
        <h2>خل الجملتين جملة وحدة</h2>
        <p className="lead">كذا كلامك يطلع مقطّع:</p>
        <div className="bits" dir="ltr" lang="en"><p>I got there early.</p><p>The place was closed.</p></div>
        <p className="lead">وكذا يقولها الأمريكي:</p>
        <p className="caption line" dir="ltr" lang="en"><span>I got there early, <b>but it turns out</b> the place was closed.</span></p>
        <footer><button className="btn" onClick={() => setPhase('mine')}>جرّب</button></footer>
      </>
    )

  if (phase === 'whole')
    return (
      <>
        <h2>الحين احك المشهد كله</h2>
        <p>نفس الجمل الأربع ورا بعض بدون توقف. الرابط يبدأ لك كل جملة.</p>
        <ol className="tale cards">
          {links.map((l) => (
            <li key={l.rest}><b dir="ltr" lang="en">{linkWords(l.stem).map(([w]) => w).join(' … ')}</b><span>{l.idea}</span></li>
          ))}
        </ol>
        <footer><Mic max={50} quiet={2.6} label="اضغط واحكها كاملة" onStart={start} onDone={told} /></footer>
      </>
    )
  if (phase === 'story')
    return (
      <>
        <h1>هذي قصتك</h1>
        <Coach coach={coach} />
        <p className="tale" dir="ltr" lang="en">{links.map((l) => <span key={l.rest}><Stem text={l.stem} /> {l.rest} </span>)}</p>
        <footer>
          <button className="btn" onClick={onNext}>{ai.gemini ? 'سولف' : 'خلصت المشهد'}</button>
          <div className="row">
            <button className="btn line" onClick={() => (start(), play(mine))}>اسمع نفسك</button>
            <button className="btn line" onClick={() => (start(), setPhase('whole'))}>احكها مرة ثانية</button>
          </div>
        </footer>
      </>
    )
  return (
    <>
      <Dots n={links.length} i={i} />
      <h2>{phase === 'mine' ? 'خلهم جملة وحدة' : 'كذا تنقال'}</h2>
      {phase === 'mine' ? (
        <>
          {x.apart ? <div className="bits" dir="ltr" lang="en">{x.apart.map((t) => <p key={t}>{t}</p>)}</div> : <p className="ar">{x.idea}</p>}
          <div className="join">
            <span>اربطهم بـ</span>
            {linkWords(x.stem).map(([w, m]) => <p key={w}><b dir="ltr" lang="en">{w}</b> {m}</p>)}
          </div>
        </>
      ) : (
        <>
          <p className="caption line" dir="ltr" lang="en"><span><Stem text={x.stem} /> {x.rest}</span></p>
          <Coach coach={coach} />
        </>
      )}
      <footer>
        {phase === 'mine' ? (
          <>
            <Mic key={i} max={14} quiet={1.5} label="اضغط وقلها كاملة" onStart={start} onDone={tried} />
            <button className="btn line" onClick={() => setPhase('shown')}>ورّني</button>
          </>
        ) : (
          <div className="row">
            <button className="btn line" onClick={() => (start(), setPhase('mine'))}>أعيدها</button>
            <button className="btn" onClick={() => (start(), next())}>{i + 1 < links.length ? 'اللي بعدها' : 'احك المشهد كله'}</button>
          </div>
        )}
      </footer>
    </>
  )
}

const full = (l) => `${l.stem} ${l.rest}`.replace(/\*/g, '')
const Stem = ({ text }) => text.split('*').map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))

function Call({ lesson, player, coach, onNext }) {
  const [state, setState] = useState('idle')
  const [turns, setTurns] = useState([])
  const [report, setReport] = useState(null)
  const [error, setError] = useState(null)
  const [tip, setTip] = useState(null)
  const [step, setStep] = useState(0)
  const kind = useRef('day')
  const session = useRef(null)
  const gone = useRef(false)
  const phrases = lesson.phrases.map((p) => plain(p.en))
  const mine = turns.filter((t) => t.who === 'me').map((t) => t.text)
  const last = turns.findLast((t) => t.who === 'them')
  useEffect(() => {
    gone.current = false
    return () => {
      gone.current = true
      session.current?.stop()
    }
  }, [])

  const judge = async (list) => {
    session.current = null
    if (gone.current) return
    if (!list.some((t) => t.who === 'me')) return setState('idle')
    setState('judge')
    try {
      const r = await call('review', { transcript: list, phrases })
      if (gone.current) return
      if (kind.current === 'day' && r.about) remember(r.about)
      setStep(0)
      setReport(r)
    } catch (e) {
      setError(explain(e))
    }
    setState('idle')
  }
  const stuck = async () => {
    const at = turns.length
    setTip({ at, ar: 'لحظة…' })
    setTip({ at, ...(await call('reply', { transcript: turns }).catch((e) => ({ ar: explain(e) }))) })
  }
  const begin = async (mode) => {
    kind.current = mode
    setTip(null)
    audioCtx()
    player.current.pause()
    coach.close()
    setError(null)
    setReport(null)
    setTurns([])
    setState('wait')
    try {
      const s = await startCall({ mode, before: lesson.before, phrases, talks: get().talks, onTurns: setTurns, onEnd: judge })
      if (gone.current) return s.stop()
      session.current = s
      setState('on')
    } catch (e) {
      setError(explain(e))
      setState('idle')
    }
  }
  if (state === 'on')
    return (
      <>
        <h2>معك على الخط</h2>
        {last && <p className="caption line" dir="ltr" lang="en"><span>{last.text.trim().split(/(?<=[.?!])\s+/).slice(-2).join(' ')}</span></p>}
        {tip && turns.length <= tip.at + 1 && (
          <div className="note" role="status">{tip.en && <p className="better" dir="ltr" lang="en">{tip.en}</p>}<p>{tip.ar}</p></div>
        )}
        <section className="call">
          <p>لو جت فرصتها، قلها:</p>
          <ul>{phrases.map((p) => <li key={p} className={mine.some((t) => saidIt(p, t)) ? 'hit' : ''} dir="ltr" lang="en">{p}</li>)}</ul>
        </section>
        <footer>
          <div className="row">
            <button className="btn" disabled={!last} onClick={stuck}>وش أقول؟</button>
            <button className="btn red" onClick={() => judge(session.current.stop())}>أنهِ</button>
          </div>
        </footer>
      </>
    )
  const fix = report?.rewrites[step]
  const talking = coach.now !== 'idle' || coach.text
  if (fix)
    return (
      <>
        <Dots n={report.rewrites.length} i={step} />
        {!talking && <><h2>قلت كذا</h2><p className="was" dir="ltr" lang="en">{fix.said}</p></>}
        <h2>الأمريكي يقولها كذا</h2>
        <p className="caption line" dir="ltr" lang="en"><span>{fix.natural}</span></p>
        {!talking && <p>{fix.why}</p>}
        <Coach coach={coach} />
        <footer>
          <Mic key={step} max={14} quiet={1.5} label="قلها أنت الحين" onStart={() => coach.hush()} onDone={async (take) => coach.hear(take, `LINE: "${fix.natural}" ${measured(await check(take, fix.natural).catch(() => null))}`)} />
          <button className="btn" onClick={() => (coach.hush(), setStep(step + 1))}>{step + 1 < report.rewrites.length ? 'اللي بعدها' : 'خلصت'}</button>
        </footer>
      </>
    )
  return (
    <>
      <h1>{report ? 'خلصت المكالمة' : 'الحين بدون نص'}</h1>
      {!report && <p className="lead">{state === 'wait' ? 'يتصل…' : state === 'judge' ? 'يراجع كلامك…' : 'مكالمة صوتية حقيقية. هو يبدأ، وأنت ترد عليه بكلامك. لو علّقت، اضغط "وش أقول؟".'}</p>}
      {error && <p className="note">{error}</p>}
      {report && <p className="lead">{report.next}</p>}
      <footer>
        {report && <button className="btn" onClick={onNext}>خلصت المشهد</button>}
        <div className={report ? 'row' : 'pick'}>
          <button className={`btn ${report ? 'line' : ''}`} disabled={state !== 'idle'} onClick={() => begin('day')}>سولف عن يومك</button>
          <button className={`btn ${report ? 'line' : ''}`} disabled={state !== 'idle'} onClick={() => begin('twist')}>موقف مفاجئ</button>
        </div>
        {!report && <button className="btn line" disabled={state !== 'idle'} onClick={onNext}>خلصت المشهد</button>}
      </footer>
    </>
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
