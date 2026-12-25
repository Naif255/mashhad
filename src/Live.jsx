import { useEffect, useRef, useState } from 'react'
import { explain } from './api.js'
import { audioCtx } from './audio.js'
import { startLive } from './live.js'
import { dueKeys, findPhrase, finish, get, grade, note, plain, remember, set, useStore } from './store.js'
import Player from './Player.jsx'
import { Caption } from './ui.jsx'

const STATE = { scene: 'شف المشهد', wait: 'سام جاي…', talk: 'سام يتكلم', listen: 'دورك، يسمعك', video: 'شف المقطع', say: 'قلها الحين', check: 'يفحص نطقك…', paused: 'موقّف' }

export default function Live({ lesson, onSteps, onExit }) {
  const { cc } = useStore()
  const [stage, setStage] = useState('idle')
  const [state, setState] = useState('scene')
  const [board, setBoard] = useState(null)
  const [said, setSaid] = useState('')
  const [heard, setHeard] = useState('')
  const [time, setTime] = useState(0)
  const [ready, setReady] = useState(false)
  const [end, setEnd] = useState(null)
  const [error, setError] = useState(null)
  const player = useRef(null)
  const sam = useRef(null)
  const orb = useRef(null)
  const { phrases } = lesson
  const now = [...phrases].reverse().find((p) => time >= p.start - 0.3 && time <= lesson.end + 1)

  useEffect(() => {
    const lock = navigator.wakeLock?.request('screen').catch(() => {})
    return () => {
      sam.current?.stop()
      lock?.then((l) => l?.release())
    }
  }, [])

  const at = (line) => Math.min(phrases.length, Math.max(1, Math.round(line) || 1)) - 1
  const roll = async (from, to, rate, slack) => {
    const timer = setTimeout(() => player.current?.pause(), ((to - from) / rate + slack) * 1000)
    const ok = await player.current.play({ id: lesson.videoId, from, to, rate })
    clearTimeout(timer)
    return ok
  }
  const play = (name, { line, slow }) => {
    const n = at(line)
    const p = phrases[n]
    if (name === 'play_line') {
      setBoard({ kind: 'line', p })
      return roll(p.start - 0.25, p.end + 0.35, slow ? 0.75 : 1, 7)
    }
    setBoard({ kind: 'cue', p })
    const to = p.start - 0.3
    const from = Math.max(0, n && to - phrases[n - 1].end < 7 ? phrases[n - 1].end - 0.2 : to - 5)
    return to - from > 0.8 ? roll(from, to, 1, 11) : Promise.resolve(true)
  }

  const begin = async () => {
    audioCtx()
    setError(null)
    setEnd(null)
    setBoard(null)
    setSaid('')
    setHeard('')
    setState('scene')
    setStage('on')
    const s = get()
    sam.current = startLive({
      brief: {
        before: lesson.before,
        phrases: phrases.map((p) => plain(p.en)),
        cues: phrases.map((p) => p.cue),
        old: dueKeys(s).map((k) => findPhrase(k, s)).filter((x) => x.lesson.id !== lesson.id).slice(0, 3).map((x) => plain(x.phrase.en)),
        notes: s.notes,
        talks: s.talks,
        level: s.level,
      },
      lines: phrases.length,
      play,
      lineOf: (line) => plain(phrases[at(line)].en),
      secondsOf: (line) => phrases[at(line)].end - phrases[at(line)].start,
      stopClip: () => player.current?.pause(),
      onState: (x) => setState((old) => (old === 'scene' && x === 'wait' ? old : x)),
      onSay: (t) => (setSaid(t), setHeard('')),
      onHeard: setHeard,
      onBoard: (b) => setBoard(b.kind === 'line' ? { ...b, p: phrases[at(b.line)] } : b),
      onLevel: (v) => orb.current?.style.setProperty('--level', v),
      onFinish: (r) => {
        const missed = new Set((r.missed || []).map((n) => phrases[n - 1]?.key))
        grade(phrases.map((p) => p.key), missed)
        if (r.focus) note(r.focus)
        if (r.about) remember(r.about)
        if (r.level) set(() => ({ level: r.level.slice(0, 300) }))
        finish(lesson.id)
        player.current?.pause()
        setEnd(r)
        setStage('end')
      },
      onFail: (e) => {
        player.current?.pause()
        setError(explain(e))
        setStage('idle')
      },
    })
    const mine = sam.current
    await player.current.play({ id: lesson.videoId, from: lesson.start, to: lesson.end })
    if (mine !== sam.current) return
    setState('wait')
    mine.enter()
  }
  const quit = () => {
    sam.current?.stop()
    sam.current = null
    player.current?.pause()
    if (state !== 'scene') finish()
    setEnd({ better: [] })
    setStage('end')
  }
  const skip = () => (state === 'scene' ? player.current.pause() : sam.current?.skip())
  const hold = () => (state === 'paused' ? sam.current?.resume() : sam.current?.pause())

  return (
    <main className="stage live" style={{ '--c': lesson.color }}>
      <header className="bar">
        <button onClick={onExit}>رجوع</button>
        <button className="plain" onClick={onSteps}>التمارين لحالها</button>
      </header>
      <Player ref={player} first={{ videoId: lesson.videoId, start: lesson.start }} cc={cc && stage === 'on' && state === 'scene'} onTime={setTime} onReady={() => setReady(true)} />
      <div className="act">
        {stage === 'idle' && (
          <>
            <h1>{lesson.title}</h1>
            <p className="lead">{lesson.before}</p>
            <p className="lead">شف المشهد، وبعده يدخل معك سام. هو يشغّل ويوقف ويعطيك الدور، وأنت بس تكلّم.</p>
            {error && <p className="note" role="alert">{error}</p>}
            <footer><button className="btn" disabled={!ready} onClick={begin}>{ready ? 'يلا' : 'يفتح المقطع…'}</button></footer>
          </>
        )}
        {stage === 'on' && (
          <>
            <div className={`board ${board || state === 'scene' ? '' : 'none'}`}>
              {state === 'scene' ? (
                now && <div className="pop" key={now.key}><Caption en={now.en} /><p className="ar">{now.ar}</p></div>
              ) : board?.kind === 'line' ? (
                <div className="pop" key={board.p.key}><Caption en={board.p.en} /><p className="ar">{board.p.ar}</p>{'close' in board ? <Tip board={board} /> : board.p.say && <p className="ar say">{board.p.say}</p>}</div>
              ) : board?.kind === 'cue' ? (
                <div className="pop" key={`${board.p.key}?`}><p className="cue">{board.p.cue}</p><p className="ar">{board.p.ar}</p></div>
              ) : board?.kind === 'card' ? (
                <div className="pop" key={board.en}><p className="caption line" dir="ltr" lang="en"><span>{board.en}</span></p><p className="ar">{board.ar}</p>{'close' in board && <Tip board={board} />}</div>
              ) : null}
            </div>
            {!['scene', 'video', 'say', 'check'].includes(state) && (said || heard) && (
              <div className={`says ${heard ? 'you' : ''} ${board ? '' : 'big'}`}><b>{heard ? 'أنت' : 'سام'}</b><p dir="auto">{tail(heard || said)}</p></div>
            )}
            <footer>
              <div className={`orb ${state}`} ref={orb} role="status"><i /><p>{STATE[state]}</p></div>
              <div className="row">
                {state !== 'scene' && <button className="btn line" disabled={state === 'wait'} onClick={hold}>{state === 'paused' ? 'كمّل' : 'وقّف'}</button>}
                <button className="btn line" disabled={state === 'wait' || state === 'paused'} onClick={skip}>{state === 'scene' ? 'شفته، ناد سام' : 'عدّها'}</button>
                {state !== 'scene' && <button className="btn line" onClick={quit}>أنهِ</button>}
              </div>
            </footer>
          </>
        )}
        {stage === 'end' && (
          <>
            <h1>{end.focus ? 'يعطيك العافية' : 'وقفنا هنا'}</h1>
            {end.focus && <p className="lead">{end.focus}</p>}
            {end.better?.length > 0 && (
              <>
                <h2>كلامك الليلة، بلسان أمريكي</h2>
                <ul className="lines">{end.better.slice(0, 3).map((t) => <li key={t}><p className="caption small" dir="ltr" lang="en"><span>{t}</span></p></li>)}</ul>
              </>
            )}
            <footer>
              <button className="btn" onClick={onExit}>للرئيسية</button>
              <button className="btn line" onClick={begin}>من جديد مع سام</button>
            </footer>
          </>
        )}
      </div>
    </main>
  )
}

const Tip = ({ board }) => <p className={`verdict ${board.close ? 'ok' : ''}`}><b>{board.close ? 'مضبوطة' : 'لسه'}</b> {board.tip || (board.actor && `أنت ${board.took} ث، وهو ${board.actor} ث`)}</p>

const tail = (t) => t.trim().split(/(?<=[.?!؟])\s+/).slice(-2).join(' ')
