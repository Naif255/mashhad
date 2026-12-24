import { AutoModelForCTC, AutoProcessor, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6'

env.allowLocalModels = false
const NAME = 'Xenova/wav2vec2-base-960h'
const VOCAB = { '|': 4, E: 5, T: 6, A: 7, O: 8, N: 9, I: 10, H: 11, S: 12, R: 13, D: 14, L: 15, U: 16, M: 17, W: 18, C: 19, F: 20, G: 21, Y: 22, P: 23, B: 24, V: 25, K: 26, "'": 27, X: 28, J: 29, Q: 30, Z: 31 }
const LETTER = Object.fromEntries(Object.entries(VOCAB).map(([k, v]) => [v, k]))
const FULL = { "I'M": 'I AM', "WE'RE": 'WE ARE', "YOU'RE": 'YOU ARE', "THEY'RE": 'THEY ARE', "IT'S": 'IT IS', "HE'S": 'HE IS', "SHE'S": 'SHE IS', "THAT'S": 'THAT IS', "THERE'S": 'THERE IS', "WHAT'S": 'WHAT IS', "I'LL": 'I WILL', "I'VE": 'I HAVE', "DON'T": 'DO NOT', "DIDN'T": 'DID NOT', "CAN'T": 'CAN NOT', "LET'S": 'LET US', "WHERE'D": 'WHERE DID', "SHOULD'VE": 'SHOULD HAVE' }

let engine
const load = () =>
  (engine ||= (async () => {
    const progress_callback = (p) => p.status === 'progress' && p.file?.endsWith('.onnx') && postMessage({ progress: p.progress })
    const processor = await AutoProcessor.from_pretrained(NAME)
    const model = await AutoModelForCTC.from_pretrained(NAME, { dtype: 'q8', device: 'wasm', progress_callback })
    return { processor, model }
  })())

const clean = (t) => t.toUpperCase().replace(/[’‘]/g, "'").replace(/[^A-Z' ]/g, ' ').split(/\s+/).filter(Boolean)
const ids = (words) => [...words.join('|')].map((c) => VOCAB[c]).filter(Boolean)

function logits2log({ data, dims }) {
  const [, T, V] = dims
  const out = []
  for (let t = 0; t < T; t++) {
    const row = data.subarray(t * V, (t + 1) * V)
    let m = -Infinity
    for (const x of row) if (x > m) m = x
    let s = 0
    for (const x of row) s += Math.exp(x - m)
    const z = m + Math.log(s)
    out.push(Float32Array.from(row, (x) => x - z))
  }
  return out
}
const plus = (a, b) => (a === -Infinity ? b : b === -Infinity ? a : Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b))))

function score(L, y) {
  const S = y.length * 2 + 1
  const at = (s) => (s % 2 ? y[(s - 1) / 2] : 0)
  let a = new Float64Array(S).fill(-Infinity)
  a[0] = L[0][0]
  a[1] = L[0][at(1)]
  for (let t = 1; t < L.length; t++) {
    const b = new Float64Array(S).fill(-Infinity)
    for (let s = 0; s < S; s++) {
      let v = a[s]
      if (s) v = plus(v, a[s - 1])
      if (s > 1 && s % 2 && at(s) !== at(s - 2)) v = plus(v, a[s - 2])
      b[s] = v + L[t][at(s)]
    }
    a = b
  }
  return plus(a[S - 1], a[S - 2])
}

function align(L, y) {
  const S = y.length * 2 + 1
  const at = (s) => (s % 2 ? y[(s - 1) / 2] : 0)
  let a = new Float64Array(S).fill(-Infinity)
  a[0] = L[0][0]
  a[1] = L[0][at(1)]
  const back = []
  for (let t = 1; t < L.length; t++) {
    const b = new Float64Array(S).fill(-Infinity)
    const k = new Int8Array(S)
    for (let s = 0; s < S; s++) {
      let v = a[s]
      if (s && a[s - 1] > v) (v = a[s - 1]), (k[s] = 1)
      if (s > 1 && s % 2 && at(s) !== at(s - 2) && a[s - 2] > v) (v = a[s - 2]), (k[s] = 2)
      b[s] = v + L[t][at(s)]
    }
    back.push(k)
    a = b
  }
  let s = a[S - 1] > a[S - 2] ? S - 1 : S - 2
  const first = {}
  const last = {}
  for (let t = L.length - 1; t >= 0; t--) {
    if (s % 2) (first[(s - 1) / 2] = t), (last[(s - 1) / 2] ??= t)
    if (t) s -= back[t - 1][s]
  }
  return { first, last }
}

const swaps = (w) => {
  const out = []
  const every = (re, to, kind) => {
    for (const m of w.matchAll(re)) out.push([w.slice(0, m.index) + to + w.slice(m.index + m[0].length), kind, to])
  }
  if (FULL[w]) out.push([FULL[w], 'full'])
  every(/P(?!H)/g, 'B', 'p')
  every(/V/g, 'F', 'v')
  every(/TH/g, 'Z', 'th')
  every(/TH/g, 'S', 'th')
  every(/TH/g, 'T', 'th')
  if (/^S[TPKCMNLW]/.test(w)) out.push(['E' + w, 'cluster'])
  return out
}

async function judge(pcm, text) {
  const { processor, model } = await load()
  const t0 = performance.now()
  const { logits } = await model(await processor(pcm))
  const L = logits2log(logits)
  const words = clean(text)
  const base = score(L, ids(words))
  const best = L.map((r) => r.indexOf(Math.max(...r)))
  const heard = best.filter((x, i) => x && x !== best[i - 1]).map((x) => LETTER[x] || '').join('').replace(/\|/g, ' ').trim()
  const slips = []
  words.forEach((w, i) =>
    swaps(w).forEach(([v, kind, to]) => {
      const d = score(L, ids([...words.slice(0, i), ...v.split(' '), ...words.slice(i + 1)])) - base
      slips.push({ i, word: w, as: v, kind, to, d: +d.toFixed(1) })
    }),
  )
  const { first, last } = align(L, ids(words))
  const step = pcm.length / 16000 / L.length
  let at = 0
  const times = words.map((w) => {
    const r = [first[at] * step, (last[at + w.length - 1] + 1) * step]
    at += w.length + 1
    return r.map((x) => +x.toFixed(2))
  })
  return { heard, each: +(base / ids(words).length).toFixed(2), slips, times, ms: Math.round(performance.now() - t0) }
}

onmessage = async ({ data }) => {
  try {
    if (data.load) return await load(), postMessage({ id: data.id, ready: true })
    postMessage({ id: data.id, ...(await judge(data.pcm, data.text)) })
  } catch (e) {
    postMessage({ id: data.id, error: String(e?.message || e) })
  }
}
