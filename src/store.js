import { useSyncExternalStore } from 'react'
import { lessons as builtin } from './lessons.js'
import { extra } from './extra.js'

const KEY = 'mashhad.v2'
const GAPS = [1, 3, 7, 16, 35]
const COLORS = ['#ffc42e', '#ff7a5c', '#4fd1a5', '#6bbcff', '#ff9ec7']
const empty = { cards: {}, done: {}, timing: {}, custom: [], days: {}, cc: true, pass: '' }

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
export const useStore = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state)

export function dayKey(offset = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const allLessons = (s = state) =>
  [...builtin, ...s.custom].map((l, n) => ({
    ...l,
    color: COLORS[n % COLORS.length],
    links: l.links || extra[l.id]?.links || [],
    phrases: l.phrases.map((p, i) => ({
      ...p,
      say: p.say || extra[l.id]?.say[i],
      hard: p.hard?.map((h) => [h.en, h.ar]) || extra[l.id]?.hard[i] || [],
      key: `${l.id}:${i}`,
      ...s.timing[`${l.id}:${i}`],
    })),
  }))

export function findPhrase(key, s = state) {
  const cut = key.lastIndexOf(':')
  const lesson = allLessons(s).find((l) => l.id === key.slice(0, cut))
  const phrase = lesson?.phrases[+key.slice(cut + 1)]
  return phrase && { lesson, phrase }
}

export function nextLesson(s = state) {
  const all = allLessons(s)
  return all.find((l) => !s.done[l.id]) || [...all].sort((a, b) => (s.done[a.id] < s.done[b.id] ? -1 : 1))[0]
}

export const learned = (s = state) => Object.keys(s.cards).filter((k) => findPhrase(k, s))
export const dueKeys = (s = state) => learned(s).filter((k) => s.cards[k].due <= dayKey()).slice(0, 6)

export const grade = (keys, missed) =>
  set((s) => {
    const cards = { ...s.cards }
    keys.forEach((k) => {
      const c = cards[k]
      const box = missed.has(k) ? 0 : Math.min((c?.box ?? -1) + 1, GAPS.length - 1)
      cards[k] = { box, due: dayKey(GAPS[box]) }
    })
    return { cards }
  })

export const setTiming = (key, t) => set((s) => ({ timing: { ...s.timing, [key]: t } }))

export const finish = (id) =>
  set((s) => ({ done: { ...s.done, ...(id && { [id]: dayKey() }) }, days: { ...s.days, [dayKey()]: true } }))

export function week(s = state) {
  const today = new Date().getDay()
  return Array.from({ length: 7 }, (_, d) => ({ day: d, done: !!s.days[dayKey(d - today)], today: d === today }))
}

const norm = (t) =>
  plain(t).toLowerCase().replace(/[’‘]/g, "'").replace(/going to/g, 'gonna').replace(/got to/g, 'gotta').replace(/want to/g, 'wanna').replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean)

export function saidIt(phrase, text) {
  const p = norm(phrase)
  const t = norm(text)
  const need = Math.min(p.length, Math.max(2, Math.ceil(p.length * 0.75)))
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
    if (hit >= need) return true
  }
  return false
}

export function diff(typed, right) {
  const a = norm(typed)
  const b = norm(right)
  const t = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const out = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) out.push([a[i++], '']), j++
    else if (j < b.length && (i === a.length || t[i][j + 1] >= t[i + 1][j])) out.push([b[j++], 'add'])
    else out.push([a[i++], 'cut'])
  }
  return out
}

export function plain(en) {
  return en.replace(/[*…]/g, '')
}
export const videoIdOf = (url) => /(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/.exec(url)?.[1] || null
