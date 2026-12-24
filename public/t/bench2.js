window.bench2 = async (code, models) => {
  const out = []
  const m = await (await fetch('/t/m.json')).json()
  const b64 = (buf) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s) }
  for (const [f, text, truth] of m) {
    const audio = b64(await (await fetch(`/t/${f}.wav`)).arrayBuffer())
    const rs = await Promise.all(models.map(([model, thinking]) => fetch('/api/bench', { method: 'POST', headers: { 'content-type': 'application/json', 'x-passcode': code }, body: JSON.stringify({ audio, text, model, thinking }) }).then((r) => r.json())))
    rs.forEach((r, i) => out.push([f, truth, models[i][0].replace('gemini-', ''), r.ms, r.error?.slice(0, 120) || [r.out.close, r.out.heard, r.out.problems.map((p) => `${p.word}: ${p.did}`).join(' | ')]]))
    localStorage.__bench = JSON.stringify(out)
  }
  localStorage.__bench = JSON.stringify(out) + 'DONE'
}
