import { call } from './api.js'
import { audioCtx, closeMic, listen, openMic, toBase64, toPcm, toWav } from './audio.js'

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
      if (!pcm.length) return session.sendRealtimeInput({ text: label })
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export function startLive({ brief, lineOf, play, stopClip, onState, onSay, onHeard, onBoard, onLevel, onFinish, onFail }) {
  const ctx = audioCtx()
  const out = speaker(ctx)
  const log = []
  let session = null
  let mic = null
  let opening = null
  let closed = false
  let paused = false
  let busy = false
  let drops = 0
  let entered = false
  let fresh = true
  let resume = null
  let skipped = false
  let phase = 'video'
  let rec = null
  const tries = new Map()
  let state = ''

  const show = (s) => s !== state && onState((state = s))
  const keep = (who, text) => {
    const last = log.at(-1)
    if (last?.who === who && !fresh) last.text += text
    else log.push({ who, text })
    if (log.length > 60) log.shift()
    return log.at(-1).text
  }
  const progress = () => log.map((x) => `${x.who}: ${x.text}`).join('\n').slice(-2800)

  const micOff = () => {
    if (!mic) return
    mic.node.disconnect()
    mic.src.disconnect()
    closeMic(mic.stream)
    mic = null
    onLevel(0)
    try {
      session?.sendRealtimeInput({ audioStreamEnd: true })
    } catch {}
  }
  const micOn = () =>
    (opening ||= (async () => {
      if (mic || closed || paused) return
      const stream = await openMic()
      if (closed || paused || busy) return closeMic(stream)
      const src = ctx.createMediaStreamSource(stream)
      const node = new AudioWorkletNode(ctx, 'pcm', { numberOfOutputs: 0 })
      node.port.onmessage = ({ data }) => {
        if (closed || !session) return
        let sum = 0
        for (const x of new Int16Array(data)) sum += (x / 32768) ** 2
        onLevel(out.left() ? 0 : Math.min(1, Math.sqrt(sum / (data.byteLength / 2)) * 8))
        session.sendRealtimeInput({ audio: { data: toBase64(data), mimeType: 'audio/pcm;rate=16000' } })
      }
      src.connect(node)
      mic = { stream, src, node }
    })().finally(() => (opening = null)))

  const watch = setInterval(() => {
    if (closed) return
    show(paused ? 'paused' : busy ? phase : !session ? 'wait' : out.left() ? 'talk' : mic ? 'listen' : 'wait')
  }, 80)

  const stop = () => {
    if (closed) return
    closed = true
    clearInterval(watch)
    out.clear()
    rec?.stop()
    micOff()
    resume?.()
    try {
      session?.close()
    } catch {}
  }
  const fail = (e) => {
    if (closed) return
    stop()
    onFail(e)
  }

  const quiet = async () => {
    await sleep(120)
    while (out.left() && !closed) await sleep(60)
  }
  const hold = async (work) => {
    busy = true
    await opening
    micOff()
    let result
    do {
      if (paused) await new Promise((r) => (resume = r))
      if (closed) return
      skipped = false
      result = await work()
    } while (paused && !skipped)
    busy = false
    if (closed) return
    await micOn()
    return skipped ? 'He skipped this. Move on to something else.' : result
  }
  const clip = (args) =>
    hold(async () => {
      phase = 'video'
      return (await play('play_line', args)) ? 'Clip finished. The mic is open.' : 'The clip did not play. Carry on without it.'
    })
  const verdict = (text, r) => {
    const key = text.toLowerCase().replace(/[^a-z]/g, '')
    if (r.silent) return 'Nothing was recorded. Tell him to say it a bit louder and call have_him_say with the same sentence.'
    if (r.close) return `He said: "${r.heard}". That sounded natural. Say so in two or three words and go straight to the next thing.`
    const n = (tries.get(key) || 0) + 1
    tries.set(key, n)
    const what = r.problems?.length ? r.problems.map((p) => `"${p.word}": ${p.did}, should sound like "${p.right}"`).join('; ') : `weak words: ${(r.weak || []).join(', ')}`
    const next = n < 3 ? `Then call have_him_say with "${text}" so he does it again.` : 'He has had enough tries. Say the right version once and move on.'
    return `He said: "${r.heard}". NOT natural yet. ${what}. Do not praise him. Tell him in one Saudi Arabic sentence: ${r.tip || ''} Say the line yourself with that fixed. ${next}`
  }
  const record = (name, args) => {
    const text = name === 'act_line' ? lineOf(args.line) : String(args.english || '')
    return hold(async () => {
      if (name === 'act_line') {
        phase = 'video'
        await play('cue', args)
        if (paused || skipped || closed) return
      } else onBoard({ kind: 'card', en: text, ar: args.arabic })
      phase = 'say'
      rec = await listen({ max: 6 + text.length / 9, quiet: 1.1, onLevel })
      if (closed || paused || skipped) rec.stop()
      const take = await rec.done
      rec = null
      if (paused || skipped || closed) return
      if (!take) return verdict(text, { silent: true })
      keep('Naif', `(said the line "${text}")`)
      const check = toWav(take)
        .then((audio) => call('assess', { audio, text }))
        .catch(() => null)
      if (name === 'act_line') {
        phase = 'video'
        await play('play_line', args)
      }
      phase = 'check'
      const r = await Promise.race([check, sleep(12000)])
      if (!r) return 'The recording could not be checked. Carry on without judging it.'
      onBoard({ kind: name === 'act_line' ? 'line' : 'card', line: args.line, en: text, ar: args.arabic, close: r.close, tip: r.silent ? '' : r.tip })
      return verdict(text, r)
    })
  }
  const run = async (call, from) => {
    const args = call.args || {}
    if (call.name === 'finish') {
      await quiet()
      if (closed) return
      stop()
      return onFinish(args)
    }
    fresh = true
    keep('Remote', `${call.name} ${JSON.stringify(args)}`)
    fresh = true
    await quiet()
    const result = await (call.name === 'play_line' ? clip(args) : record(call.name, args))
    if (!closed && session && session === from) session.sendToolResponse({ functionResponses: [{ id: call.id, name: call.name, response: { result } }] })
  }

  let queue = Promise.resolve()
  const link = async (hello) => {
    let mine = null
    const early = []
    const take = (m) => {
      if (closed) return
      const c = m.serverContent
      if (c) {
        if (c.interrupted) {
          out.clear()
          fresh = true
        }
        c.modelTurn?.parts?.forEach((p) => p.inlineData?.data && out.push(p.inlineData.data))
        if (c.inputTranscription?.text) {
          if (log.at(-1)?.who !== 'Naif') fresh = true
          onHeard(keep('Naif', c.inputTranscription.text))
          fresh = false
        }
        if (c.outputTranscription?.text) {
          if (log.at(-1)?.who !== 'Sam') fresh = true
          onSay(keep('Sam', c.outputTranscription.text))
          fresh = false
        }
        if (c.turnComplete) fresh = true
      }
      m.toolCall?.functionCalls?.forEach((f) => (queue = queue.then(() => run(f, mine)).catch(fail)))
    }
    const callbacks = {
      onmessage: (m) => (mine ? take(m) : early.push(m)),
      onerror: () => {},
      onclose: () => {
        if (closed || session !== mine || !mine) return
        session = null
        if (++drops > 4) return fail(new Error('network'))
        link(entered).catch(fail)
      },
    }
    const s = await dial({ kind: 'live', ...brief, progress: log.length ? progress() : '' }, callbacks)
    if (closed) return s.close()
    mine = session = s
    early.forEach(take)
    if (hello) await enter()
  }
  const enter = async () => {
    while ((busy || !session) && !closed) await sleep(100)
    if (closed || paused) return
    await micOn()
    const back = entered
    entered = true
    session?.sendRealtimeInput({ text: back ? '(You are back. Carry on.)' : '(The scene just ended. Come in now.)' })
  }

  const ready = Promise.all([ctx.audioWorklet.addModule('/pcm.js'), link(false)])
  ready.catch(() => {})
  return {
    stop,
    async enter() {
      try {
        await ready
        await enter()
      } catch (e) {
        fail(e)
      }
    },
    skip() {
      if (busy) {
        skipped = true
        rec?.stop()
        return stopClip()
      }
      out.clear()
      session?.sendRealtimeInput({ text: '(He tapped skip. Move on to the next thing now.)' })
    },
    pause() {
      paused = true
      out.clear()
      micOff()
      if (busy) {
        rec?.stop()
        stopClip()
      }
    },
    async resume() {
      paused = false
      if (busy) return resume?.()
      try {
        await micOn()
        session?.sendRealtimeInput({ text: '(He paused and is back. Pick up where you left off in one short sentence.)' })
      } catch (e) {
        fail(e)
      }
    },
  }
}
