import { useState } from 'react'
import { get, set, useStore } from './store.js'

export default function Settings({ status, onBack }) {
  const s = useStore()
  const [pass, setPass] = useState(s.pass)
  const [note, setNote] = useState(null)
  const state = (on) => (on ? 'شغّال' : 'مو شغّال')

  const save = () => {
    const { pass: _, ...rest } = get()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(rest)], { type: 'application/json' }))
    a.download = 'mashhad-backup.json'
    a.click()
  }
  const load = async (file) => {
    try {
      const d = JSON.parse(await file.text())
      if (typeof d.cards !== 'object' || !Array.isArray(d.custom)) throw 0
      set(() => ({ ...d, pass: get().pass }))
      setNote('رجع تقدمك من النسخة.')
    } catch {
      setNote('الملف مو نسخة من مشهد.')
    }
  }

  return (
    <main className="page">
      <header className="top">
        <h1>الإعدادات</h1>
        <button className="link" onClick={onBack}>رجوع</button>
      </header>
      <section>
        <h2>الذكاء الاصطناعي</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            set(() => ({ pass: pass.trim() }))
          }}
        >
          <label htmlFor="pass">رمزك الخاص (APP_PASSCODE)</label>
          <div className="row">
            <input id="pass" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} />
            <button className="btn">احفظ</button>
          </div>
        </form>
        {status.locked && !status.ok && s.pass && <p className="error">الرمز ما يطابق اللي في Vercel.</p>}
        {status.locked === false && <p className="quiet">ما فيه رمز مضاف في Vercel، والذكاء الاصطناعي ما يشتغل بدونه.</p>}
        <dl>
          <div><dt>المحادثة وإضافة المقاطع (Gemini)</dt><dd>{state(status.ok && status.gemini)}</dd></div>
          <div><dt>درجات النطق (Azure)</dt><dd>{state(status.ok && status.azure)}</dd></div>
        </dl>
      </section>
      <section>
        <h2>تقدمك</h2>
        <p>محفوظ على هالجهاز بس. خذ نسخة قبل ما تغيّر جوالك أو تمسح بيانات المتصفح.</p>
        <div className="row">
          <button className="btn" onClick={save}>نزّل نسخة</button>
          <label className="btn ghost">
            رجّع نسخة
            <input type="file" accept="application/json" hidden onChange={(e) => e.target.files[0] && load(e.target.files[0])} />
          </label>
        </div>
        {note && <p className="quiet" role="status">{note}</p>}
      </section>
    </main>
  )
}
