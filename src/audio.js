let ctx
export const audioCtx = () => {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)()
  if (ctx.state !== 'running') ctx.resume()
  return ctx
}

export async function openMic() {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    })
  } catch {
    throw new Error('mic')
  }
}

export async function record() {
  audioCtx()
  const stream = await openMic()
  const rec = new MediaRecorder(stream)
  const chunks = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const ended = new Promise((r) => (rec.onstop = r))
  rec.start()
  return async () => {
    if (rec.state !== 'inactive') rec.stop()
    await ended
    stream.getTracks().forEach((t) => t.stop())
    return new Blob(chunks, { type: rec.mimeType })
  }
}

export async function toWav(blob) {
  const src = await audioCtx().decodeAudioData(await blob.arrayBuffer())
  const off = new OfflineAudioContext(1, Math.ceil(src.duration * 16000), 16000)
  const node = off.createBufferSource()
  node.buffer = src
  node.connect(off.destination)
  node.start()
  const pcm = (await off.startRendering()).getChannelData(0)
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
  let peak = 0
  pcm.forEach((x, i) => {
    peak = Math.max(peak, Math.abs(x))
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true)
  })
  return { base64: toBase64(v.buffer), silent: peak < 0.01 }
}

export function toBase64(buffer) {
  const b = new Uint8Array(buffer)
  let s = ''
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return btoa(s)
}

export function playBlob(blob) {
  return new Promise((done) => {
    const url = URL.createObjectURL(blob)
    const a = new Audio(url)
    const end = () => (URL.revokeObjectURL(url), done())
    a.onended = end
    a.onerror = end
    a.play().catch(end)
  })
}

export function say(text) {
  if (!('speechSynthesis' in window)) return Promise.resolve()
  speechSynthesis.cancel()
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'en-US'
    u.voice = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-') === 'en-US') || null
    u.onend = done
    u.onerror = done
    setTimeout(done, 1500 + text.length * 120)
    speechSynthesis.speak(u)
  })
}
