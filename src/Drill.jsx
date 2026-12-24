import { useRef, useState } from 'react'
import { playBlob, say } from './audio.js'
import { gradeWord, knowWord, plain, useStore } from './store.js'
import { Caption, Recorder } from './ui.jsx'

export function Drill({ items, refill, track = true, onDone }) {
  const s = useStore()
  const [queue, setQueue] = useState(items)
  const [i, setI] = useState(0)
  const [shown, setShown] = useState(false)
  const [mine, setMine] = useState(null)
  const missed = useRef(new Map())
  const w = queue[i]

  const reveal = async (blob) => {
    setMine(blob)
    setShown(true)
    await say(plain(w.line))
    await playBlob(blob)
  }
  const move = (q, n) => {
    setShown(false)
    setMine(null)
    setQueue(q)
    if (n < q.length) setI(n)
    else onDone([...missed.current.values()])
  }
  const rate = (g) => {
    window.speechSynthesis?.cancel()
    const seen = missed.current.has(w.id)
    if (track && !seen) gradeWord(w.id, g)
    const redo = g === 'miss' && !seen
    if (redo) missed.current.set(w.id, w)
    move(redo ? [...queue, w] : queue, i + 1)
  }
  const know = () => {
    const extra = refill?.().find((x) => !s.words[x.id] && !queue.some((r) => r.id === x.id))
    knowWord(w.id)
    const rest = queue.filter((r) => r.id !== w.id)
    move(extra ? [...rest, extra] : rest, i)
  }

  return (
    <section className="work">
      <p className="quiet">{i + 1} من {queue.length}</p>
      <h2>{shown ? 'كذا تنقال' : w.choppy ? `قلها جملة وحدة. الرابط: ${w.kind}` : w.model ? 'نفس القالب، بس من يومك' : 'قلها بالإنجليزي'}</h2>
      {w.choppy ? <p className="prompt choppy" dir="ltr" lang="en">{w.choppy}</p> : <p className="prompt">{w.lineAr}</p>}
      {w.model && !shown && <p className="model" dir="ltr" lang="en">{plain(w.model)}</p>}
      {shown ? (
        <>
          <Caption en={w.line} />
          {w.tip && <p>{w.tip}</p>}
          {w.en && <p className="meaning"><bdi lang="en">{w.en}</bdi> <span>{w.ar}</span></p>}
          <p className="quiet">لو قلتها بكلمات ثانية طبيعية، احسبها طلعت.</p>
        </>
      ) : (
        !w.model && <Hint key={w.id + i} w={w} />
      )}
      <div className="dock">
        {shown ? (
          <>
            <button className="btn ghost" onClick={() => reveal(mine)}>اسمعها واسمع نفسك</button>
            <div className="row even">
              <button className="btn" onClick={() => rate('miss')}>ما طلعت</button>
              <button className="btn" onClick={() => rate('hard')}>طلعت بصعوبة</button>
              <button className="btn" onClick={() => rate('easy')}>طلعت على طول</button>
            </div>
          </>
        ) : (
          <>
            <Recorder key={w.id + i} onDone={reveal} label={w.model ? 'رد سريع: 8 ثواني' : 'سجّل وقلها'} limit={w.model ? 8 : 12} count={!!w.model} />
            {track && <button className="btn ghost" onClick={know}>أعرفها وأستخدمها، شيلها</button>}
          </>
        )}
      </div>
    </section>
  )
}

function Hint({ w }) {
  const [on, setOn] = useState(false)
  return on ? (
    <p className="meaning"><bdi lang="en">{w.en || w.line.split('*')[1]}</bdi></p>
  ) : (
    <button className="link" onClick={() => setOn(true)}>{w.choppy ? 'عطني الرابط بس' : 'عطني التعبير بس'}</button>
  )
}
