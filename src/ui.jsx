import { useEffect, useRef, useState } from 'react'
import { record, toWav } from './audio.js'

export function Caption({ en, hidden }) {
  if (hidden) return null
  const parts = en.split('*')
  return (
    <p className="caption" dir="ltr" lang="en">
      <span>{parts.map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))}</span>
    </p>
  )
}

export function Recorder({ onDone, onStart, auto, limit = 12, label = 'سجّل صوتك', disabled, count }) {
  const [on, setOn] = useState(false)
  const [error, setError] = useState(null)
  const stop = useRef(null)
  const busy = useRef(false)
  const gone = useRef(false)
  const timer = useRef(null)
  const [left, setLeft] = useState(limit)
  useEffect(() => {
    if (!on || !count) return
    setLeft(limit)
    const t = setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000)
    return () => clearInterval(t)
  }, [on])

  const end = async () => {
    clearTimeout(timer.current)
    const s = stop.current
    stop.current = null
    if (!s) return
    setOn(false)
    const blob = await s()
    if (gone.current) return
    try {
      onDone(blob, await toWav(blob))
    } catch {
      onDone(blob, { silent: true })
    }
  }
  const begin = async () => {
    if (busy.current || stop.current) return
    busy.current = true
    setError(null)
    onStart?.()
    try {
      const s = await record()
      if (gone.current) return void s()
      stop.current = s
      setOn(true)
      timer.current = setTimeout(end, limit * 1000)
    } catch {
      setError('المايك مقفول. اسمح للموقع باستخدامه من إعدادات المتصفح.')
    } finally {
      busy.current = false
    }
  }
  useEffect(() => {
    gone.current = false
    if (auto) begin()
    return () => {
      gone.current = true
      clearTimeout(timer.current)
      stop.current?.()
      stop.current = null
    }
  }, [])

  return (
    <div className="recorder">
      <button className={`rec ${on ? 'rec-on' : ''}`} onClick={on ? end : begin} disabled={disabled}>
        <i aria-hidden="true" />
        {on ? (count ? `خلصت، باقي ${left}` : 'خلصت') : label}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}
