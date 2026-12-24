import { useEffect, useImperativeHandle, useRef, useState } from 'react'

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

export default function Player({ first, cc, onTime, onReady, ref }) {
  const box = useRef(null)
  const yt = useRef(null)
  const video = useRef(first.videoId)
  const job = useRef(null)
  const started = useRef(false)
  const tick = useRef(onTime)
  const [error, setError] = useState(null)
  const [tap, setTap] = useState(false)
  const showCc = useRef(cc)
  tick.current = onTime
  showCc.current = cc
  const retry = (j) => {
    j.tries++
    j.at = Date.now()
    yt.current?.loadVideoById({ videoId: video.current, startSeconds: j.from })
  }
  const captions = () => {
    const p = yt.current
    try {
      if (!showCc.current) return p?.unloadModule?.('captions')
      p?.loadModule?.('captions')
      p?.setOption?.('captions', 'fontSize', 3)
    } catch {}
  }

  useEffect(() => {
    let dead = false
    const slot = document.createElement('div')
    box.current.replaceChildren(slot)
    loadApi()
      .then((YT) => {
        if (dead) return
        const p = new YT.Player(slot, {
          videoId: first.videoId,
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, controls: 0, disablekb: 1, iv_load_policy: 3, fs: 0, start: Math.floor(first.start), origin: location.origin },
          events: {
            onReady: () => {
              if (dead) return
              yt.current = p
              onReady?.()
            },
            onStateChange: (e) => {
              if (e.data !== 1) return
              setTap(false)
              captions()
            },
            onApiChange: () => {
              try {
                showCc.current && p.setOption('captions', 'fontSize', 3)
              } catch {}
            },
            onError: (e) => {
              if (dead) return
              const j = job.current
              if (![100, 101, 150].includes(e.data) && j && j.tries < 3) return void setTimeout(() => job.current === j && retry(j), 800)
              setError(e.data)
              j?.done(false)
            },
          },
        })
      })
      .catch(() => !dead && setError('net'))

    const loop = setInterval(() => {
      const p = yt.current
      if (!p?.getCurrentTime) return
      const t = p.getCurrentTime()
      const on = p.getPlayerState() === 1
      const j = job.current
      if (on) tick.current?.(t)
      if (!j) return
      if (on && t >= j.from - 1.5 && t < j.to) j.seen = true
      const stuck = Date.now() - j.at > 6000 * j.tries && ![2, 5].includes(p.getPlayerState())
      if (!j.seen && stuck && j.tries < 3) return retry(j)
      if (!j.seen && stuck) setTap('slow')
      if (j.seen && (t >= j.to - 0.04 || p.getPlayerState() === 0)) {
        job.current = null
        p.pauseVideo()
        j.done(true)
      }
    }, 40)
    return () => {
      dead = true
      clearInterval(loop)
      job.current?.done(false)
      yt.current?.destroy?.()
      yt.current = null
    }
  }, [])

  useEffect(captions, [cc])

  useImperativeHandle(ref, () => ({
    play({ id = video.current, from, to, rate = 1 }) {
      job.current?.done(false)
      job.current = null
      const p = yt.current
      if (!p) return Promise.resolve(false)
      const start = Math.max(0, from)
      if (id !== video.current || !started.current) {
        started.current = true
        video.current = id
        p.loadVideoById({ videoId: id, startSeconds: start })
      } else {
        if (Math.abs(p.getCurrentTime() - start) > 0.5) p.seekTo(start, true)
        p.playVideo()
      }
      p.setPlaybackRate(rate)
      const hint = setTimeout(() => job.current && !job.current.seen && p.getPlayerState() !== 3 && setTap(true), 3500)
      return new Promise((resolve) => {
        const j = { from: start, to, seen: false, tries: 1, at: Date.now(), done: (ok) => (clearTimeout(hint), setTap(false), resolve(ok)) }
        job.current = j
      })
    },
    mute(on) {
      on ? yt.current?.mute?.() : yt.current?.unMute?.()
    },
    pause() {
      job.current?.done(false)
      job.current = null
      yt.current?.pauseVideo?.()
    },
  }))

  return (
    <div className="screen">
      <div className="screen-box" ref={box} />
      {tap && error === null && <p className="tap" role="status">{tap === 'slow' ? 'يوتيوب معلّق. اضغط على الفيديو، أو ارجع وافتح المشهد من جديد.' : 'اضغط زر التشغيل على الفيديو نفسه'}</p>}
      {error !== null && (
        <p className="screen-error" role="alert">
          {error === 'net' ? 'يوتيوب ما فتح. تأكد من النت وحدّث الصفحة.' : 'هذا المقطع ما يشتغل برا يوتيوب. ارجع واختر مشهد ثاني.'}
        </p>
      )}
    </div>
  )
}
