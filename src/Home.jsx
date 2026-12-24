import { useState } from 'react'
import { call, explain } from './api.js'
import { allLessons, dueKeys, findPhrase, learned, nextLesson, set, useStore, week } from './store.js'

const still = (l, size) => `https://i.ytimg.com/vi/${l.videoId}/${size}${l.frame || 'default'}.jpg`
const fallback = (l) => (e) => {
  const next = `https://i.ytimg.com/vi/${l.videoId}/hqdefault.jpg`
  if (e.target.src !== next) e.target.src = next
}
const DAYS = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']

export default function Home({ ai, onOpen, onReview, onSettings }) {
  const s = useStore()
  const all = allLessons(s)
  const today = nextLesson(s)
  const due = dueKeys(s)
  const known = learned(s)

  return (
    <main className="home">
      <section className="hero" style={{ '--c': today.color }}>
        <button onClick={() => onOpen(today)}>
          <img src={still(today, 'maxres')} alt="" onError={fallback(today)} />
          <h1>{today.title}</h1>
          <p>{today.before}</p>
          <span className="btn">{ai.gemini ? 'شفه مع سام' : 'شف المشهد'}</span>
        </button>
      </section>

      {due.length > 0 && (
        <button className="due" onClick={() => onReview(due.map((k) => findPhrase(k, s)))}>
          <b>{due.length === 1 ? 'جملة رجعت لك' : due.length === 2 ? 'جملتين رجعوا لك' : `${due.length} جمل رجعت لك`}</b>
          <span>تشوف المشهد وتقولها قبلهم</span>
        </button>
      )}

      <ol className="week" aria-label="أيامك هالأسبوع">
        {week(s).map((d) => <li key={d.day} className={`${d.done ? 'on' : ''} ${d.today ? 'now' : ''}`}>{DAYS[d.day]}</li>)}
      </ol>

      <ul className="wall">
        {all.filter((l) => l.id !== today.id).map((l) => (
          <li key={l.id} style={{ '--c': l.color }}>
            <button onClick={() => onOpen(l)}>
              <img src={still(l, 'mq')} alt="" onError={fallback(l)} loading="lazy" />
              <b>{l.title}</b>
              <small dir={l.episode ? 'ltr' : undefined}>{s.done[l.id] ? 'خلصته' : l.episode || 'مقطعك'}</small>
            </button>
          </li>
        ))}
      </ul>

      {known.length > 0 && (
        <section className="mine">
          <h2>جملك</h2>
          <ul>
            {known.map((k) => findPhrase(k, s)).map((x) => (
              <li key={x.phrase.key}><button onClick={() => onReview([x])}><span dir="ltr" lang="en">{x.phrase.en.replace(/\*/g, '')}</span><small>{x.phrase.ar}</small></button></li>
            ))}
          </ul>
        </section>
      )}

      <footer className="foot">
        {ai.gemini && <Add />}
        <button onClick={onSettings}>الإعدادات</button>
      </footer>
    </main>
  )
}

function Add() {
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(null)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setNote(null)
        try {
          const l = await call('lesson', { url })
          set((s) => ({ custom: [...s.custom, l] }))
          setUrl('')
          setNote(`انضاف: ${l.title}`)
        } catch (err) {
          setNote(explain(err))
        }
        setBusy(false)
      }}
    >
      <label htmlFor="clip">أضف مشهد من يوتيوب</label>
      <div className="row">
        <input id="clip" dir="ltr" inputMode="url" placeholder="https://youtu.be/..." value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn" disabled={busy || !url}>{busy ? 'يشوفه…' : 'أضف'}</button>
      </div>
      {note && <p role="status">{note}</p>}
    </form>
  )
}
