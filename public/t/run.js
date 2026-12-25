(() => {
  const L = (window.__log = [])
  const t0 = Date.now()
  const add = (k, v) => {
    const last = L.at(-1)
    if (last && last[1] === k && ['sam', 'heard', 'naif'].includes(k)) last[2] += v
    else L.push([+((Date.now() - t0) / 1000).toFixed(1), k, v])
  }
  const code = window.__code
  try {
    localStorage['mashhad.v2'] = JSON.stringify({ pass: code, ...(window.__state || {}) })
  } catch {}
  let ctx, dest
  const ear = () => {
    ctx ||= new AudioContext()
    dest ||= ctx.createMediaStreamDestination()
    return ctx
  }
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: async () => (ear(), dest.stream.clone()) },
  })
  const b64 = (buf) => {
    const b = new Uint8Array(buf)
    let s = ''
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
    return btoa(s)
  }
  const un = (s) => new Int16Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer)
  const WS = window.WebSocket
  let N, busy = false, queue = [], turnSam = [], lastTool = null, info
  let lastPcm = []
  const sayLine = () => N?.send(JSON.stringify({ realtimeInput: { text: `(Say this now, the way you would, in your accent, nothing else: "${lastTool.name === 'act_line' ? info.phrases[lastTool.args.line - 1] : lastTool.args.english}")` } }))
  const state = () => document.querySelector('.orb')?.className.replace('orb ', '') || ''
  let prev = ''
  setInterval(() => {
    const s = state()
    if (s === prev) return
    add('state', (prev = s))
    if (window.__skip && s === 'video' && lastTool?.name === 'act_line') setTimeout(() => [...document.querySelectorAll('button')].find((b) => b.innerText === 'عدّها')?.click(), 600)
    if (s === 'say' && N) {
      busy = true
      sayLine()
    }
  }, 50)

  async function naif() {
    const r = await fetch('/api/token', { method: 'POST', headers: { 'content-type': 'application/json', 'x-passcode': encodeURIComponent(code) }, body: JSON.stringify({ kind: 'naif', phrases: info.phrases, before: info.before }) })
    const t = await r.json()
    if (!t.token) return add('naif-token', JSON.stringify(t))
    const ws = new WS(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${t.token}`)
    ws.onopen = () => ws.send(JSON.stringify({ setup: { model: `models/${t.model}` } }))
    ws.onclose = (e) => {
      add('naif-close', `${e.code} ${e.reason}`)
      N = null
      setTimeout(naif, 500)
    }
    ws.onmessage = async (e) => {
      const m = JSON.parse(typeof e.data === 'string' ? e.data : await e.data.text())
      if (m.setupComplete) {
        add('naif-ready', '')
        N = ws
        if (busy && !queue.length) state() === 'say' ? sayLine() : ((busy = false), (turnSam = lastPcm), react())
        return
      }
      const c = m.serverContent
      c?.modelTurn?.parts?.forEach((p) => p.inlineData && (state() === 'say' ? stream(un(p.inlineData.data)) : queue.push(un(p.inlineData.data))))
      if (c?.outputTranscription) add('naif', c.outputTranscription.text)
      if (c?.turnComplete) speak()
    }
  }
  const until = (f) => new Promise((r) => { const i = setInterval(() => f() && (clearInterval(i), r()), 60) })
  let edge = 0
  const stream = (p) => {
    ear()
    const buf = ctx.createBuffer(1, p.length, 24000)
    buf.getChannelData(0).set(Float32Array.from(p, (x) => x / 32768))
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(dest)
    edge = Math.max(edge, ctx.currentTime + 0.25)
    src.start(edge)
    edge += buf.duration
  }
  async function speak() {
    const parts = queue
    queue = []
    const n = parts.reduce((a, p) => a + p.length, 0)
    if (!n) return (busy = false)
    await until(() => ['listen', 'say'].includes(state()))
    ear()
    const buf = ctx.createBuffer(1, n, 24000)
    let at = 0
    for (const p of parts) {
      buf.getChannelData(0).set(Float32Array.from(p, (x) => x / 32768), at)
      at += p.length
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(dest)
    src.onended = () => (add('naif-done', +buf.duration.toFixed(1)), (busy = false))
    add('naif-speaks', +buf.duration.toFixed(1))
    src.start()
  }
  async function react() {
    if (busy || !N) return
    busy = true
    const pcm = turnSam
    turnSam = []
    lastPcm = pcm
    await until(() => state() === 'listen')
    await new Promise((r) => setTimeout(r, 400))
    if (state() !== 'listen') return (busy = false)
    N.send(JSON.stringify({ realtimeInput: { activityStart: {} } }))
    {
      for (const p of pcm) {
        const o = new Int16Array(Math.floor((p.length * 2) / 3))
        for (let i = 0; i < o.length; i++) o[i] = p[Math.floor(i * 1.5)]
        N.send(JSON.stringify({ realtimeInput: { audio: { data: b64(o.buffer), mimeType: 'audio/pcm;rate=16000' } } }))
      }
      if (window.__nudge) N.send(JSON.stringify({ realtimeInput: { text: window.__nudge } })), (window.__nudge = null)
    }
    N.send(JSON.stringify({ realtimeInput: { activityEnd: {} } }))
  }

  window.WebSocket = class extends WS {
    constructor(...a) {
      super(...a)
      this.addEventListener('close', (e) => add('sam-close', `${e.code} ${e.reason}`))
      this.addEventListener('message', async (e) => {
        const m = JSON.parse(typeof e.data === 'string' ? e.data : e.data instanceof Blob ? await e.data.text() : new TextDecoder().decode(e.data))
        if (m.setupComplete) add('sam-ready', '')
        if (m.goAway) add('goaway', JSON.stringify(m.goAway))
        const c = m.serverContent
        c?.modelTurn?.parts?.forEach((p) => {
          if (p.inlineData) turnSam.push(un(p.inlineData.data))
          else add('part', JSON.stringify(p).slice(0, 200))
        })
        if (c?.outputTranscription) add('sam', c.outputTranscription.text)
        if (c?.inputTranscription) add('heard', c.inputTranscription.text)
        if (c?.interrupted) add('interrupted', '')
        m.toolCall?.functionCalls?.forEach((f) => (add('tool', `${f.name} ${JSON.stringify(f.args)}`), (lastTool = f), (turnSam = [])))
        if (c?.turnComplete) {
          add('turn', '')
          if (turnSam.length) react()
        }
      })
    }
    send(d) {
      try {
        const j = JSON.parse(d)
        if (j.realtimeInput?.text) add('app', j.realtimeInput.text)
        if (j.toolResponse) add('result', JSON.stringify(j.toolResponse).slice(0, 900))
      } catch {}
      super.send(d)
    }
  }
  const f0 = window.fetch
  window.fetch = async (u, o) => {
    const r = await f0(u, o)
    if (String(u).includes('/api/assess')) add('assess', await r.clone().text())
    if (String(u).includes('/api/token') && r.status !== 200) add('token-fail', `${r.status} ${await r.clone().text()}`)
    if (String(u).includes('/api/token') && JSON.parse(o.body).kind === 'live' && !info) (info = JSON.parse(o.body)), naif()
    return r
  }
  setInterval(() => (localStorage.__log = JSON.stringify(L)), 400)
})()
