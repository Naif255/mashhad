import { call } from './api.js'
import { audioCtx, closeMic, openMic, toBase64, toPcm } from './audio.js'

function speaker(ctx) {
  let at = 0
  const live = new Set()
  return {
    push(b64) {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const pcm = new Int16Array(bytes.buffer, 0, bytes.length >> 1)
      const buf = ctx.createBuffer(1, pcm.length, 24000)
      const ch = buf.getChannelData(0)
      for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768
      const n = ctx.createBufferSource()
      n.buffer = buf
      n.connect(ctx.destination)
      at = Math.max(at, ctx.currentTime + 0.05)
      n.start(at)
      at += buf.duration
      live.add(n)
      n.onended = () => live.delete(n)
    },
    clear() {
      live.forEach((n) => n.stop())
      live.clear()
      at = 0
    },
    left: () => Math.max(0, at - ctx.currentTime),
  }
}

async function dial(brief, callbacks) {
  try {
    return await connect(brief, 'v1beta', callbacks)
  } catch (e) {
    if (['passcode', 'nokey', 'quota'].includes(e.message)) throw e
    return connect(brief, 'v1alpha', callbacks)
  }
}

async function connect(brief, apiVersion, callbacks) {
  const [{ GoogleGenAI }, t] = await Promise.all([
    import('@google/genai/web'),
    call('token', { ...brief, apiVersion }),
  ])
  const ai = new GoogleGenAI({
    apiKey: t.token,
    httpOptions: { apiVersion: t.apiVersion, ...(window.__GENAI_BASE__ && { baseUrl: window.__GENAI_BASE__ }) },
  })
  let timer
  const limit = new Promise((_, no) => (timer = setTimeout(() => no(new Error('network')), 15000)))
  try {
    return await Promise.race([ai.live.connect({ model: t.model, config: t.config, callbacks }), limit])
  } finally {
    clearTimeout(timer)
  }
}

export async function startCall({ onTurns, onEnd, ...brief }) {
  const ctx = audioCtx()
  const stream = await openMic()
  const out = speaker(ctx)
  let turns = []
  let open = false
  let closed = false
  let session, mic, node

  const add = (who, text) => {
    if (!text) return
    const last = turns.at(-1)
    turns = last?.who === who ? [...turns.slice(0, -1), { who, text: last.text + text }] : [...turns, { who, text }]
    onTurns(turns)
  }

  const stop = () => {
    if (closed) return turns
    closed = true
    out.clear()
    node?.disconnect()
    mic?.disconnect()
    closeMic(stream)
    try {
      session?.close()
    } catch {}
    return turns
  }

  const callbacks = {
    onmessage: ({ serverContent: c }) => {
      if (closed || !c) return
      if (c.interrupted) out.clear()
      c.modelTurn?.parts?.forEach((p) => p.inlineData?.data && out.push(p.inlineData.data))
      add('me', c.inputTranscription?.text)
      add('them', c.outputTranscription?.text)
    },
    onerror: () => {},
    onclose: () => {
      if (open && !closed) {
        stop()
        onEnd(turns)
      }
    },
  }

  try {
    await ctx.audioWorklet.addModule('/pcm.js')
    session = await dial({ kind: 'call', ...brief }, callbacks)
  } catch (e) {
    stop()
    throw e
  }
  if (closed) {
    session.close()
    return { stop }
  }
  open = true
  mic = ctx.createMediaStreamSource(stream)
  node = new AudioWorkletNode(ctx, 'pcm', { numberOfOutputs: 0 })
  node.port.onmessage = ({ data }) =>
    closed || session.sendRealtimeInput({ audio: { data: toBase64(data), mimeType: 'audio/pcm;rate=16000' } })
  mic.connect(node)
  session.sendRealtimeInput({ text: 'The call just connected. You speak first.' })
  return { stop }
}

export function makeCoach(brief) {
  const ctx = audioCtx()
  const out = speaker(ctx)
  let session = null
  let opening = null
  let job = null
  let stale = false
  let closed = false

  const end = (fn, value) => {
    const j = job
    job = null
    clearTimeout(j?.timer)
    j?.[fn](value)
  }
  const callbacks = {
    onmessage: ({ serverContent: c }) => {
      if (!c || closed) return
      if (stale) {
        if (c.interrupted || c.turnComplete) stale = false
        return
      }
      if (!job) return
      c.modelTurn?.parts?.forEach((p) => {
        if (!p.inlineData?.data) return
        job.heard = true
        out.push(p.inlineData.data)
      })
      if (c.outputTranscription?.text) {
        job.heard = true
        job.text += c.outputTranscription.text
        job.onText(job.text)
      }
      if (c.turnComplete && job.heard) {
        const j = job
        j.complete = true
        clearTimeout(j.timer)
        j.timer = setTimeout(() => job === j && end('ok', j.text.trim()), out.left() * 1000 + 100)
      }
    },
    onerror: () => {},
    onclose: () => {
      session = null
      stale = false
      if (job && !job.complete) end('no', new Error('network'))
    },
  }
  const open = () =>
    session ||
    (opening ||= dial({ kind: 'coach', ...brief }, callbacks)
      .then((s) => (closed ? s.close() : (session = s)))
      .finally(() => (opening = null)))

  const hush = () => {
    out.clear()
    if (!job) return
    if (!job.complete) stale = true
    end('ok', null)
  }
  const send = async (pcm, label, onText) => {
    await open()
    if (closed || !session) throw new Error('network')
    return new Promise((ok, no) => {
      job = { ok, no, onText, text: '', timer: setTimeout(() => ((stale = true), end('no', new Error('network'))), 20000) }
      session.sendRealtimeInput({ activityStart: {} })
      session.sendRealtimeInput({ text: label })
      for (let i = 0; i < pcm.length; i += 1600)
        session.sendRealtimeInput({ audio: { data: toBase64(pcm.slice(i, i + 1600).buffer), mimeType: 'audio/pcm;rate=16000' } })
      session.sendRealtimeInput({ activityEnd: {} })
    })
  }
  return {
    warm: () => Promise.resolve(open()).catch(() => {}),
    hush,
    async hear(take, label, onText) {
      hush()
      const pcm = take ? await toPcm(take) : new Int16Array(0)
      try {
        return await send(pcm, label, onText)
      } catch (e) {
        if (closed || session || e.message !== 'network') throw e
        return send(pcm, label, onText)
      }
    },
    close() {
      closed = true
      hush()
      try {
        session?.close()
      } catch {}
    },
  }
}
