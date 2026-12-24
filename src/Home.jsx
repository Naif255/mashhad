import { useState } from 'react'
import { call, explain } from './api.js'
import { allLessons, dueKeys, findPhrase, nextLesson, plain, set, toggleUsed, useStore, dayKey, savedStep, week } from './store.js'
import { say } from './audio.js'

const count = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many}`)

export default function Home({ ai, onStart, onSettings }) {
  const s = useStore()
  const lesson = nextLesson(s)
  const due = dueKeys(s)
  const days = week(s)
  const doneDays = days.filter((d) => d.done).length
  const resume = savedStep(lesson.id, s)
  const cards = Object.entries(s.cards)
    .map(([key, c]) => ({ key, ...c, ...findPhrase(key, s) }))
    .filter((c) => c.phrase)
  const used = cards.filter((c) => c.used.length).length

  return (
    <main className="page home">
      <header className="top">
        <h1>مشهد</h1>
        <button className="link" onClick={onSettings}>الإعدادات</button>
      </header>

      <section className="today">
        <button className="poster" onClick={() => onStart(lesson)} aria-label={`ابدأ مشهد ${lesson.title}`}>
          <img src={`https://i.ytimg.com/vi/${lesson.videoId}/hqdefault.jpg`} alt="" onError={(e) => (e.target.hidden = true)} />
          <span className="poster-text">
            <span>{lesson.title}</span>
          </span>
        </button>
        <p>{lesson.before}</p>
        <button className="btn big" onClick={() => onStart(lesson)}>{resume ? 'كمّل من وين وقفت' : 'ابدأ جلسة اليوم'}</button>
        <p className="quiet">
          {s.days[dayKey()] ? 'خلصت جلسة اليوم. اللي بعدها زيادة منك.' : 'نص ساعة، والموقع يمشّيك خطوة خطوة.'}
          {due.length > 0 && ` تبدأ بمراجعة ${count(due.length, 'جملة', 'جملتين', 'جمل', 'جملة')}.`}
        </p>
        <div className="week">
          <ol aria-label={`${doneDays} أيام هالأسبوع`}>
            {days.map((d) => <li key={d.day} className={`${d.done ? 'on' : ''} ${d.today ? 'now' : ''}`}><i />{['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'][d.day]}</li>)}
          </ol>
          <p>{doneDays >= 5 ? 'كمّلت هدف الأسبوع.' : `هدفك 5 أيام من 7. سويت ${doneDays}، وعادي يفوتك يومين.`}</p>
        </div>
      </section>

      {cards.length > 0 && (
        <section>
          <h2>طلعت منك في الواقع؟</h2>
          <p className="quiet">
            {used
              ? `${count(used, 'جملة وحدة', 'جملتين', 'جمل', 'جملة')} من ${cards.length} قلتها في كلام حقيقي. علّم على أي جملة قلتها اليوم.`
              : 'علّم على أي جملة قلتها اليوم في كلام حقيقي، حتى لو برسالة.'}
          </p>
          <ul className="bank">
            {cards.slice(-6).reverse().map((c) => {
              const today = c.used.includes(dayKey())
              return (
                <li key={c.key}>
                  <button className="tick" aria-pressed={today} aria-label={`قلت: ${plain(c.phrase.en)}`} onClick={() => toggleUsed(c.key)} />
                  <button className="bank-line" onClick={() => say(plain(c.phrase.en))}>
                    <span dir="ltr" lang="en">{plain(c.phrase.en)}</span>
                    <small>{c.phrase.ar}</small>
                  </button>
                  {c.used.length > 0 && <span className="times">{c.used.length}×</span>}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <details className="more">
        <summary>اختر مشهد ثاني أو أضف مقطع</summary>
        <ul className="scenes">
          {allLessons(s).map((l) => (
            <li key={l.id}>
              <button onClick={() => onStart(l)}>
                <span>{l.title}</span>
                <small dir="ltr">{l.episode || 'YouTube'}</small>
                {s.done[l.id] && <em>خلصته</em>}
              </button>
            </li>
          ))}
        </ul>
        <AddClip ai={ai} />
      </details>
    </main>
  )
}

function AddClip({ ai }) {
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(null)
  if (!ai.gemini) return <p className="quiet">تقدر تضيف أي مقطع من يوتيوب بعد ما تشغّل الذكاء الاصطناعي من الإعدادات.</p>
  return (
    <form
      className="add"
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
      <label htmlFor="clip">أضف مقطع من يوتيوب</label>
      <div className="row">
        <input id="clip" dir="ltr" inputMode="url" placeholder="https://youtu.be/..." value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn" disabled={busy || !url}>{busy ? 'يشوف المقطع…' : 'أضف'}</button>
      </div>
      {note && <p className="quiet" role="status">{note}</p>}
    </form>
  )
}
