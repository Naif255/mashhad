import { get16k } from './audio.js'

const FLAG = 'mashhad.ear'
const LIMIT = { full: 3, p: -4, v: -2, cluster: 0, 'th:Z': -5, 'th:S': -5, 'th:T': 0 }
let worker
let ready
let n = 0
const jobs = new Map()

const ask = (m, transfer = []) =>
  new Promise((ok, no) => {
    jobs.set(++n, { ok, no })
    worker.postMessage({ ...m, id: n }, transfer)
  })

export function warm() {
  return (ready ||= (async () => {
    const tries = +(localStorage[FLAG] || 0)
    if (tries > 1) throw new Error('ear')
    localStorage[FLAG] = tries + 1
    worker = new Worker('/ear.js', { type: 'module' })
    worker.onmessage = ({ data }) => {
      const j = jobs.get(data.id)
      if (!j) return
      jobs.delete(data.id)
      data.error ? j.no(new Error(data.error)) : j.ok(data)
    }
    worker.onerror = () => {
      jobs.forEach((j) => j.no(new Error('ear')))
      jobs.clear()
    }
    await ask({ load: true })
    localStorage[FLAG] = 0
  })())
}

const words = (t) => t.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean)
const sound = (as, w) => {
  const i = [...w].findIndex((c, k) => c !== as[k])
  return as[i]?.toLowerCase()
}
const low = (t) => t.toLowerCase().replace(/\bi\b/g, 'I')
const slip = ({ word, as, kind }) => {
  const w = low(word)
  if (kind === 'full') return { word: w, did: `said "${low(as)}" in full`, tip: `قلت "${low(as)}" كاملة، والأمريكي يدمجها: "${w}".` }
  if (kind === 'p') return { word: w, did: 'the p came out as b', tip: `الـ p في "${w}" طلعت b. اقفل شفايفك وافتحها بنفخة هوا.` }
  if (kind === 'v') return { word: w, did: 'the v came out as f', tip: `الـ v في "${w}" طلعت f. نفس حركة الفم، بس خل صوتك يهتز معها.` }
  if (kind === 'th') return { word: w, did: `the th came out as ${sound(as, word)}`, tip: `الـ th في "${w}" طلعت ${sound(as, word)}. خل طرف لسانك بين أسنانك.` }
  return { word: w, did: 'added a vowel before it', tip: `زدت حركة قبل "${w}". ابدأها بالـ s على طول.` }
}

export async function check(buffer, text, actor) {
  await warm()
  const pcm = await get16k(buffer)
  const r = await ask({ pcm, text }, [pcm.buffer])
  const want = words(text)
  const got = new Set(words(r.heard))
  const same = want.filter((w) => got.has(w)).length / want.length
  if (r.each < -3.6 || (same < 0.34 && r.each < -2.2)) return { close: false, heard: r.heard.toLowerCase(), other: true, issues: [], tip: 'الكلام طلع مختلف عن الجملة. اسمعها وقلها مثله.' }

  const best = new Map()
  for (const s of r.slips) {
    if (s.d < LIMIT[s.kind === 'th' ? `th:${s.as.includes('Z') && !s.word.includes('Z') ? 'Z' : sound(s.as, s.word) === 's' ? 'S' : 'T'}` : s.kind]) continue
    if (!best.has(s.i) || best.get(s.i).d < s.d) best.set(s.i, s)
  }
  const issues = [...best.values()].sort((a, b) => b.d - a.d).map(slip)
  const took = r.times.at(-1)[1] - r.times[0][0]
  const fair = actor || text.replace(/[^a-z]/gi, '').length * 0.075
  const spoken = text.trim().split(/\s+/)
  let gap = null
  r.times.forEach(([a], i) => {
    const hole = i && a - r.times[i - 1][1]
    if (hole > 0.38 && !/[.,?!]$/.test(spoken[i - 1] || '') && hole > (gap?.hole || 0)) gap = { hole, a: want[i - 1], b: want[i] }
  })
  if (gap) issues.push({ word: `${gap.a} ${gap.b}`, did: `stopped for ${gap.hole.toFixed(1)}s between them`, tip: `وقفت بين "${gap.a}" و"${gap.b}". الصقهم ببعض.` })
  else if (took > fair * 1.55 && took - fair > 0.5) issues.push({ word: text, did: `took ${took.toFixed(1)}s, the actor takes ${fair.toFixed(1)}s`, tip: 'بطيئة مقارنة فيه. قلها بنفس واحد وادمج الكلمات.' })
  return { close: !issues.length, heard: r.heard.toLowerCase(), issues: issues.slice(0, 2), tip: issues[0]?.tip || '', took: +took.toFixed(1), actor: actor && +actor.toFixed(1) }
}

export const facts = (r) => (r.other ? `different words, something like "${r.heard}"` : r.issues.map((p) => `"${p.word}": ${p.did}`).join('; '))
