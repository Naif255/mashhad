import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { set, videoIdOf } from './store.js'

let ready
const loadApi = () =>
  (ready ||= new Promise((ok, no) => {
    if (window.YT?.Player) return ok(window.YT)
    window.onYouTubeIframeAPIReady = () => ok(window.YT)
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.onerror = () => {
      ready = null
      no(new Error('yt'))
    }
    document.head.append(s)
  }))

export default function Player({ lesson, ref }) {
  const box = useRef(null)
  const yt = useRef(null)
  const watch = useRef(null)
  const cancel = useRef(() => {})
  const whenReady = useRef(null)
  const [tap, setTap] = useState(false)
  const [error, setError] = useState(null)
  const [link, setLink] = useState('')

  useEffect(() => {
    let dead = false
    let player
    let markReady
    whenReady.current = new Promise((r) => (markReady = r))
    setError(null)
    const slot = document.createElement('div')
    box.current.replaceChildren(slot)
    loadApi()
      .then((YT) => {
        if (dead) return
        player = new YT.Player(slot, {
          videoId: lesson.videoId,
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, start: Math.floor(lesson.start), origin: location.origin },
          events: {
            onReady: () => {
              if (dead) return
              yt.current = player
              markReady()
            },
            onError: (e) => {
              if (dead) return
              yt.current = null
              markReady()
              cancel.current()
              setError(e.data)
            },
          },
        })
      })
      .catch(() => {
        markReady()
        if (!dead) setError('net')
      })
    return () => {
      dead = true
      cancel.current()
      yt.current = null
      player?.destroy?.()
    }
  }, [lesson.videoId])

  useImperativeHandle(ref, () => ({
    async play(from, to, rate = 1) {
      cancel.current()
      let dropped = false
      cancel.current = () => (dropped = true)
      if (!yt.current) await whenReady.current
      const p = yt.current
      if (dropped || !p) return false
      p.setPlaybackRate(rate)
      p.seekTo(Math.max(0, from), true)
      p.playVideo()
      return new Promise((resolve) => {
        const hint = setTimeout(() => setTap(true), 3000)
        const done = (ok) => {
          clearInterval(watch.current)
          clearTimeout(hint)
          setTap(false)
          cancel.current = () => {}
          resolve(ok)
        }
        cancel.current = () => done(false)
        let seen = false
        watch.current = setInterval(() => {
          const t = p.getCurrentTime()
          const playing = p.getPlayerState() === 1
          if (playing) {
            clearTimeout(hint)
            setTap(false)
          }
          if (playing && t >= from - 2 && t < to) seen = true
          if (seen && (t >= to || p.getPlayerState() === 0)) {
            p.pauseVideo()
            done(true)
          }
        }, 60)
      })
    },
    pause() {
      cancel.current()
      yt.current?.pauseVideo()
    },
    now: () => yt.current?.getCurrentTime() ?? 0,
  }))

  const id = videoIdOf(link)
  return (
    <div className="screen">
      {tap && error === null && <p className="tap" role="status">اضغط زر التشغيل على الفيديو نفسه، أول مرة بس.</p>}
      <div className="screen-box" ref={box} />
      {error !== null && (
        <div className="screen-error" role="alert">
          <p>
            {error === 'net'
              ? 'يوتيوب ما فتح. تأكد من النت وحدّث الصفحة.'
              : 'المقطع ما يشتغل هنا، يا محذوف يا ممنوع في بلدك أو برا يوتيوب.'}
          </p>
          {error !== 'net' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (id) set((s) => ({ swap: { ...s.swap, [lesson.id]: id } }))
              }}
            >
              <label htmlFor="swap">الصق رابط نسخة ثانية من نفس المشهد</label>
              <input id="swap" dir="ltr" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} />
              <button className="btn" disabled={!id}>بدّل المقطع</button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
