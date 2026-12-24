import { useSyncExternalStore } from 'react'
import { lessons as builtin } from './lessons.js'
import { words } from './words.js'
import { links } from './links.js'
import { spells } from './spell.js'

const KEY = 'mashhad.v1'
const GAPS = [1, 3, 7, 16, 35]
const empty = { cards: {}, done: {}, timing: {}, swap: {}, custom: [], days: {}, words: {}, progress: null, pass: '' }

let state = load()
const subs = new Set()

function load() {
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return empty
  }
}

export function set(fn) {
  state = { ...state, ...fn(state) }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {}
  subs.forEach((f) => f())
}

export const get = () => state
export const useStore = () =>
  useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state)

export function dayKey(offset = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function allLessons(s = state) {
  return [...builtin, ...s.custom].map((l) => {
    const swapped = s.swap[l.id]
    return {
      ...l,
      videoId: swapped || l.videoId,
      phrases: l.phrases.map((p, i) => ({ ...p, key: `${l.id}:${i}`, ...s.timing[`${l.id}:${i}`] })),
    }
  })
}

export const findPhrase = (key, s = state) => {
  const cut = key.lastIndexOf(':')
  const lesson = allLessons(s).find((l) => l.id === key.slice(0, cut))
  return lesson && { lesson, phrase: lesson.phrases[+key.slice(cut + 1)] }
}

export const nextLesson = (s = state) => {
  const all = allLessons(s)
  return (
    all.find((l) => !s.done[l.id]) ||
    [...all].sort((a, b) => (s.done[a.id] < s.done[b.id] ? -1 : 1))[0]
  )
}

export const dueKeys = (s = state, limit = 3) =>
  Object.entries(s.cards)
    .filter(([k, c]) => c.due <= dayKey() && findPhrase(k, s)?.phrase)
    .sort((a, b) => (a[1].due < b[1].due ? -1 : 1))
    .slice(0, limit)
    .map(([k]) => k)

export function grade(key, g) {
  set((s) => {
    const c = s.cards[key] || { box: 0, used: [] }
    const box = g === 'easy' ? Math.min(c.box + 1, GAPS.length - 1) : g === 'hard' ? c.box : 0
    return { cards: { ...s.cards, [key]: { ...c, box, due: dayKey(g === 'miss' ? 1 : GAPS[box]) } } }
  })
}

export const wordRound = (place, s = state, size = 8) => {
  const pool = place === 'links' ? links : place === 'spell' ? spells : words.filter((w) => !place || w.place === place)
  const due = pool.filter((w) => s.words[w.id]?.due <= dayKey())
  const fresh = pool.filter((w) => !s.words[w.id]).sort(() => Math.random() - 0.5)
  const later = pool.filter((w) => !s.words[w.id]?.known && s.words[w.id]?.due > dayKey()).sort((a, b) => (s.words[a.id].due < s.words[b.id].due ? -1 : 1))
  const first = [...due, ...fresh].slice(0, size)
  return first.length ? first : later.slice(0, size)
}

export const mixRound = (s = state) => [...wordRound(null, s, 3), ...wordRound('links', s, 2)]

export const oldLines = (lesson, s = state) =>
  Object.entries(s.cards)
    .filter(([k]) => !k.startsWith(`${lesson.id}:`) && findPhrase(k, s)?.phrase)
    .sort((a, b) => a[1].used.length - b[1].used.length || a[1].box - b[1].box)
    .slice(0, 2)
    .map(([k]) => plain(findPhrase(k, s).phrase.en))

export const week = (s = state) => {
  const today = new Date().getDay()
  return Array.from({ length: 7 }, (_, d) => ({ day: d, done: !!s.days[dayKey(d - today)], today: d === today }))
}

export const saveStep = (lesson, step) => set(() => ({ progress: { lesson, step, day: dayKey() } }))
export const savedStep = (lesson, s = state) =>
  s.progress?.lesson === lesson && s.progress.day === dayKey() ? s.progress.step : null

const norm = (t) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/going to/g, 'gonna').replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean)
export function saidIt(phrase, text) {
  const p = norm(phrase)
  const t = norm(text)
  const need = Math.max(2, Math.ceil(p.length * 0.75))
  for (let i = 0; i < t.length; i++) {
    let hit = 0
    let at = 0
    for (const w of t.slice(i, i + p.length + 3)) {
      const f = p.indexOf(w, at)
      if (f >= 0) {
        hit++
        at = f + 1
      }
    }
    if (hit >= Math.min(need, p.length)) return true
  }
  return false
}

export const knowWord = (id) =>
  set((s) => ({ words: { ...s.words, [id]: { box: GAPS.length - 1, due: '9999-12-31', known: true } } }))

export function gradeWord(id, g) {
  set((s) => {
    const was = s.words[id]
    const box = g === 'easy' ? (was ? Math.min(was.box + 1, GAPS.length - 1) : 1) : g === 'hard' ? was?.box || 0 : 0
    return { words: { ...s.words, [id]: { box, due: dayKey(GAPS[box]) } } }
  })
}

export function finish(lesson) {
  set((s) => {
    const cards = { ...s.cards }
    lesson.phrases.forEach((p) => {
      cards[p.key] ||= { box: 0, due: dayKey(1), used: [] }
    })
    return { cards, done: { ...s.done, [lesson.id]: dayKey() }, progress: null, days: { ...s.days, [dayKey()]: true } }
  })
}

export const toggleUsed = (key) =>
  set((s) => {
    const c = s.cards[key]
    const t = dayKey()
    const used = c.used.includes(t) ? c.used.filter((d) => d !== t) : [...c.used, t]
    return { cards: { ...s.cards, [key]: { ...c, used } } }
  })

export const setTiming = (key, t) => set((s) => ({ timing: { ...s.timing, [key]: t } }))
export const plain = (en) => en.replace(/\*/g, '')
export const videoIdOf = (url) =>
  /(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/.exec(url)?.[1] || null
