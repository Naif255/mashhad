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
const low = (t) => t.toLowerCase().replace(/\bi\b/g, 'I')
const seen = {}
const vary = (kind, list) => list[(seen[kind] = (seen[kind] ?? -1) + 1) % list.length]
const slip = ({ word, as, kind, to }) => {
  const w = low(word)
  const x = low(as)
  const t = to?.toLowerCase()
  if (kind === 'full')
    return { word: w, did: `said "${x}" in full`, tip: vary(kind, [`قلت "${x}" كاملة، والأمريكي يدمجها: "${w}".`, `رجعت فصلتها. لا تقول "${x}"، قل "${w}" كأنها كلمة وحدة.`, `"${x}" تطلع كأنك تقرأ من كتاب. خلها "${w}" وامش.`, `نفس سالفة قبل شوي: "${x}" لازم تصير "${w}".`]) }
  if (kind === 'p')
    return { word: w, did: 'the p came out as b', tip: vary(kind, [`الـ p في "${w}" طلعت b. اقفل شفايفك وافتحها بنفخة هوا.`, `"${w}" لسه فيها b. حط يدك قدام فمك، لازم تحس بهوا.`]) }
  if (kind === 'v')
    return { word: w, did: 'the v came out as f', tip: vary(kind, [`الـ v في "${w}" طلعت f. نفس حركة الفم، بس خل صوتك يهتز معها.`, `"${w}" طلعت بدون صوت. حط يدك على حلقك، لازم يهتز مع الـ v.`]) }
  if (kind === 'th')
    return { word: w, did: `the th came out as ${t}`, tip: vary(kind, [`الـ th في "${w}" طلعت ${t}. خل طرف لسانك بين أسنانك.`, `"${w}" لسه فيها ${t}. قلها مثل الثاء والذال عندنا بالضبط.`]) }
  return { word: w, did: 'added a vowel before it', tip: `زدت حركة قبل "${w}". ابدأها بالـ s على طول.` }
}

export async function check(buffer, text, actor) {
  await warm()
  const pcm = await get16k(buffer)
  const r = await ask({ pcm, text }, [pcm.buffer])
  const want = words(text)
  const got = new Set(words(r.heard))
  const same = want.filter((w) => got.has(w)).length / want.length
  const best = new Map()
  for (const s of r.slips) {
    if (s.d < LIMIT[s.kind === 'th' ? `th:${s.to}` : s.kind]) continue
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
  if (!issues.length && (r.each < -3.6 || (same < 0.34 && r.each < -2.2)))
    return { close: false, heard: r.heard.toLowerCase(), other: true, issues, tip: `انسمعت كذا: "${r.heard.toLowerCase()}". اسمعني وقلها مثلي.` }
  if (gap) issues.push({ word: `${gap.a} ${gap.b}`, did: `stopped for ${gap.hole.toFixed(1)}s between them`, tip: vary('gap', [`وقفت بين "${gap.a}" و"${gap.b}". الصقهم ببعض.`, `فيه فراغ قبل "${gap.b}". كأن "${gap.a} ${gap.b}" كلمة وحدة.`]) })
  else if (took > fair * 1.55 && took - fair > 0.5) issues.push({ word: text, did: `took ${took.toFixed(1)}s, the actor takes ${fair.toFixed(1)}s`, tip: vary('slow', [`أخذت ${took.toFixed(1)} ثانية، وهو قالها في ${fair.toFixed(1)}. ادمج الكلمات بنفس واحد.`, 'لسه تمشي كلمة كلمة. ارمها كلها مرة وحدة.', 'أسرع شوي، كأنك مستعجل وطالع من الباب.']) })
  return { close: !issues.length, heard: r.heard.toLowerCase(), issues: issues.slice(0, 2), tip: issues[0]?.tip || '', took: +took.toFixed(1), actor: actor && +actor.toFixed(1) }
}

export const facts = (r) => (r.other ? `different words, something like "${r.heard}"` : r.issues.map((p) => `"${p.word}": ${p.did}`).join('; '))
