let ctx

const route = (type) => {
  try {
    if (navigator.audioSession) navigator.audioSession.type = type
  } catch {}
}

export function audioCtx() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)()
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
  return ctx
}

export async function openMic() {
  route('play-and-record')
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    })
  } catch {
    route('playback')
    throw new Error('mic')
  }
}

export function closeMic(stream) {
  stream?.getTracks().forEach((t) => t.stop())
  route('playback')
}

export async function listen({ max = 8, quiet = 1.2, onLevel }) {
  const ac = audioCtx()
  const stream = await openMic()
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t))
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined)
  const chunks = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const ended = new Promise((r) => (rec.onstop = r))
  const src = ac.createMediaStreamSource(stream)
  const meter = ac.createAnalyser()
  meter.fftSize = 1024
  src.connect(meter)
  const buf = new Float32Array(meter.fftSize)
  const began = performance.now()
  let floor = 0.004
  let spoke = 0
  let last = 0
  let finish
  const done = new Promise((r) => (finish = r))
  rec.start(250)

  let over = false
  const stop = async () => {
    if (over) return
    over = true
    clearInterval(tick)
    if (rec.state !== 'inactive') rec.stop()
    await ended
    src.disconnect()
    closeMic(stream)
    onLevel?.(0)
    try {
      const buffer = await audioCtx().decodeAudioData(await new Blob(chunks, { type: rec.mimeType }).arrayBuffer())
      finish(trim(buffer))
    } catch {
      finish(null)
    }
  }
  const tick = setInterval(() => {
    meter.getFloatTimeDomainData(buf)
    let sum = 0
    for (const x of buf) sum += x * x
    const rms = Math.sqrt(sum / buf.length)
    const now = (performance.now() - began) / 1000
    if (now < 0.25) floor = Math.max(floor, rms)
    const loud = rms > Math.min(0.03, floor * 2.2 + 0.004)
    if (loud) {
      spoke += 0.05
      last = now
    }
    onLevel?.(Math.min(1, rms * 9))
    if (now > max || (spoke > 0.25 && now - last > quiet) || (now > 10 && !spoke)) stop()
  }, 50)
  return { stop, done }
}

function trim(buffer) {
  const d = buffer.getChannelData(0)
  let peak = 0
  for (const x of d) peak = Math.max(peak, Math.abs(x))
  if (peak < 0.015) return null
  const edge = peak * 0.08
  let a = 0
  let b = d.length - 1
  while (a < b && Math.abs(d[a]) < edge) a++
  while (b > a && Math.abs(d[b]) < edge) b--
  a = Math.max(0, a - buffer.sampleRate * 0.15)
  b = Math.min(d.length, b + buffer.sampleRate * 0.25)
  if (b - a < buffer.sampleRate * 0.3) return null
  const out = audioCtx().createBuffer(1, Math.round(b - a), buffer.sampleRate)
  const gain = Math.min(6, 0.9 / peak)
  const o = out.getChannelData(0)
  for (let i = 0; i < o.length; i++) o[i] = d[Math.round(a) + i] * gain
  return out
}

export function join(buffers, gap = 0.3) {
  const ac = audioCtx()
  const rate = buffers[0].sampleRate
  const pad = Math.round(rate * gap)
  const out = ac.createBuffer(1, buffers.reduce((n, b) => n + b.length + pad, 0), rate)
  let at = 0
  for (const b of buffers) {
    out.getChannelData(0).set(b.getChannelData(0), at)
    at += b.length + pad
  }
  return out
}

let playing
export const hush = () => {
  try {
    playing?.stop()
  } catch {}
}
export function play(buffer) {
  route('playback')
  const ac = audioCtx()
  hush()
  return new Promise((done) => {
    const n = ac.createBufferSource()
    n.buffer = buffer
    n.connect(ac.destination)
    n.onended = done
    setTimeout(done, buffer.duration * 1000 + 400)
    playing = n
    n.start()
  })
}

export async function get16k(buffer) {
  const off = new OfflineAudioContext(1, Math.ceil(buffer.duration * 16000), 16000)
  const node = off.createBufferSource()
  node.buffer = buffer
  node.connect(off.destination)
  node.start()
  return (await off.startRendering()).getChannelData(0)
}

export async function toPcm(buffer) {
  return Int16Array.from(await get16k(buffer), (x) => Math.max(-1, Math.min(1, x)) * 32767)
}

export async function toWav(buffer) {
  const pcm = await get16k(buffer)
  const v = new DataView(new ArrayBuffer(44 + pcm.length * 2))
  const text = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  text(0, 'RIFF')
  v.setUint32(4, 36 + pcm.length * 2, true)
  text(8, 'WAVEfmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, 16000, true)
  v.setUint32(28, 32000, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  text(36, 'data')
  v.setUint32(40, pcm.length * 2, true)
  pcm.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true))
  return toBase64(v.buffer)
}

export function toBase64(buffer) {
  const b = new Uint8Array(buffer)
  let s = ''
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return btoa(s)
}
