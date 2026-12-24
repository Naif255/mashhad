import { useEffect, useRef, useState } from 'react'
import { say } from './audio.js'
import { gradeWord } from './store.js'

const clean = (t) => t.trim().toLowerCase().replace(/[’‘`]/g, "'")

function Marks({ typed, right }) {
  const a = clean(typed)
  const b = right
  const t = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const out = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) out.push([a[i++], '']), j++
    else if (j < b.length && (i === a.length || t[i][j + 1] >= t[i + 1][j])) out.push([b[j++], 'add'])
    else out.push([a[i++], 'cut'])
  }
  return (
    <p className="marks" dir="ltr" lang="en" aria-label={`كتبت ${a} والصح ${b}`}>
      {out.map(([c, k], n) => (k === 'add' ? <ins key={n}>{c}</ins> : k === 'cut' ? <del key={n}>{c}</del> : <span key={n}>{c}</span>))}
    </p>
  )
}

export function SpellDrill({ items, onDone }) {
  const [queue, setQueue] = useState(items)
  const [i, setI] = useState(0)
  const [text, setText] = useState('')
  const [phase, setPhase] = useState('type')
  const [wrong, setWrong] = useState('')
  const field = useRef(null)
  const missed = useRef(new Set())
  const w = queue[i]
  const full = w.line.replace('___', w.en)

  useEffect(() => {
    field.current?.focus()
  }, [i, phase])

  const next = () => {
    setText('')
    setPhase('type')
    if (i + 1 < queue.length) setI(i + 1)
    else onDone(missed.current.size)
  }
  const check = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    const right = clean(text) === w.en
    if (phase === 'type') {
      if (!missed.current.has(w.id)) gradeWord(w.id, right ? 'easy' : 'miss')
      if (right) return setPhase('ok')
      setWrong(text)
      if (!missed.current.has(w.id)) setQueue((q) => [...q, w])
      missed.current.add(w.id)
      setText('')
      return setPhase('fix')
    }
    if (right) next()
    else {
      setWrong(text)
      setText('')
    }
  }

  return (
    <form className="work" onSubmit={check}>
      <h2>{phase === 'ok' ? 'صح' : phase === 'fix' ? 'شف وين الغلط، واكتبها من جديد' : 'اسمعها واكتبها'}</h2>
      <p className="prompt choppy" dir="ltr" lang="en">{phase === 'ok' ? full : w.line.replace('___', '______')}</p>
      {phase === 'fix' && <Marks typed={wrong} right={w.en} />}
      {phase !== 'type' && (
        <>
          <p className="caption" dir="ltr" lang="en">
            <span>{w.mark.split('*').map((x, n) => (n % 2 ? <b key={n}>{x}</b> : x))}</span>
          </p>
          <p>{w.tip}</p>
        </>
      )}
      {phase !== 'ok' && (
        <input
          ref={field} dir="ltr" lang="en" className="spell" aria-label="اكتب الكلمة" value={text}
          onChange={(e) => setText(e.target.value)}
          autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="done"
        />
      )}
      <div className="dock">
        <div className="row even">
          <button type="button" className="btn ghost" onClick={() => say(full)}>اسمع الجملة</button>
          <button type="button" className="btn ghost" onClick={() => say(w.en)}>اسمع الكلمة</button>
        </div>
        {phase === 'ok' ? (
          <button type="button" className="btn big" onClick={next} autoFocus>التالي</button>
        ) : (
          <button className="btn big" disabled={!text.trim()}>تأكد</button>
        )}
      </div>
    </form>
  )
}
