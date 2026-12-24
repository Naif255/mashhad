import { useEffect, useRef, useState } from 'react'
import { audioCtx, listen } from './audio.js'

export function Caption({ en, small }) {
  return (
    <p className={`caption ${small ? 'small' : ''}`} dir="ltr" lang="en">
      <span>{en.split('*').map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))}</span>
    </p>
  )
}

export function Mic({ onDone, onStart, auto, max, quiet, label, disabled, bare }) {
  const [state, setState] = useState('idle')
  const [note, setNote] = useState(null)
  const ring = useRef(null)
  const session = useRef(null)
  const gone = useRef(false)

  const begin = async () => {
    if (state !== 'idle') return
    setNote(null)
    setState('open')
    onStart?.()
    try {
      const s = await listen({ max, quiet, onLevel: (v) => ring.current?.style.setProperty('--level', v) })
      if (gone.current) return void s.stop()
      session.current = s
      setState('on')
      const take = await s.done
      session.current = null
      if (gone.current) return
      setState('idle')
      if (take) onDone(take)
      else setNote('ما انسمع صوتك. قرّب الجوال وجرّب مرة ثانية.')
    } catch {
      if (gone.current) return
      setState('idle')
      setNote('المايك مقفول. اضغط aA أو القفل بجنب الرابط، واسمح بالمايك.')
    }
  }
  useEffect(() => {
    gone.current = false
    if (auto) begin()
    return () => {
      gone.current = true
      session.current?.stop()
    }
  }, [])

  return (
    <div className={`mic ${bare ? 'bare' : ''}`}>
      <button
        ref={ring}
        className={state}
        onPointerDown={audioCtx}
        onClick={() => (state === 'on' ? session.current?.stop() : begin())}
        disabled={disabled || state === 'open'}
        aria-label={state === 'on' ? 'وقّف التسجيل' : label}
      >
        <i />
      </button>
      <p role="status">{bare && !note && state === 'idle' ? null : note || (state === 'on' ? 'أسمعك، تكلم' : state === 'open' ? 'لحظة…' : label)}</p>
    </div>
  )
}
