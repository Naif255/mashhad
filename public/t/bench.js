
window.bench = async (code, lines, models) => {
  const post = (p, b) => fetch('/api/' + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-passcode': code }, body: JSON.stringify(b) }).then((r) => r.json())
  const out = { runs: [] }
  const save = () => (localStorage.__bench = JSON.stringify(out))
  out.models = (await post('bench', { list: 1 })).filter?.((m) => /flash|live|audio/.test(m))
  save()
  const t = await post('token', { kind: 'naif', phrases: lines.map((l) => l[0]), before: '' })
  const un = (s) => new Int16Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer)
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${t.token}`)
  let parts = [], done
  ws.onopen = () => ws.send(JSON.stringify({ setup: { model: `models/${t.model}` } }))
  await new Promise((ok) => {
    ws.onmessage = async (e) => {
      const m = JSON.parse(typeof e.data === 'string' ? e.data : await e.data.text())
      if (m.setupComplete) return ok()
      m.serverContent?.modelTurn?.parts?.forEach((p) => p.inlineData && parts.push(un(p.inlineData.data)))
      if (m.serverContent?.turnComplete) done()
    }
  })
  const wav = (pcm, rate) => {
    const v = new DataView(new ArrayBuffer(44 + pcm.length * 2))
    const tx = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
    tx(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); tx(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); tx(36, 'data'); v.setUint32(40, pcm.length * 2, true)
    pcm.forEach((x, i) => v.setInt16(44 + i * 2, x, true))
    const b = new Uint8Array(v.buffer); let s = ''
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
    return btoa(s)
  }
  for (const [text, how] of lines) {
    parts = []
    const wait = new Promise((r) => (done = r))
    ws.send(JSON.stringify({ realtimeInput: { text: `(${how}: "${text}")` } }))
    await wait
    const all = new Int16Array(parts.reduce((a, p) => a + p.length, 0)); let at = 0
    for (const p of parts) all.set(p, at), (at += p.length)
    const small = Int16Array.from({ length: Math.floor(all.length / 1.5) }, (_, i) => all[Math.floor(i * 1.5)])
    const audio = wav(small, 16000)
    for (const [model, thinking] of models) {
      const r = await post('bench', { audio, text, model, thinking })
      out.runs.push([how.slice(0, 12), text, model, thinking, r.ms, r.error || [r.out.close, r.out.heard, r.out.problems.map((p) => `${p.word}: ${p.did}`).join(' | '), r.out.tip]])
      save()
    }
  }
  out.done = true
  save()
}
