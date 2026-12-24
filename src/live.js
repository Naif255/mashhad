import { call } from './api.js'
import { audioCtx, openMic, toBase64 } from './audio.js'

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
    talking: () => at > ctx.currentTime,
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

export async function startCall({ scene, phrases, old, onTurns, onEnd }) {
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
    stream.getTracks().forEach((t) => t.stop())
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
    try {
      session = await connect({ scene, phrases, old }, 'v1beta', callbacks)
    } catch (e) {
      if (['passcode', 'nokey', 'quota'].includes(e.message)) throw e
      session = await connect({ scene, phrases, old }, 'v1alpha', callbacks)
    }
  } catch (e) {
    stop()
    throw e
  }
  open = true
  mic = ctx.createMediaStreamSource(stream)
  node = new AudioWorkletNode(ctx, 'pcm', { numberOfOutputs: 0 })
  node.port.onmessage = ({ data }) =>
    closed || session.sendRealtimeInput({ audio: { data: toBase64(data), mimeType: 'audio/pcm;rate=16000' } })
  mic.connect(node)
  session.sendRealtimeInput({ text: 'The scene starts now. You speak first, in character.' })
  return { stop, talking: out.talking }
}
