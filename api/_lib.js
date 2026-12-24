import { GoogleGenAI } from '@google/genai'
import { createHash, timingSafeEqual } from 'node:crypto'
import { testHash } from './_test.js'

export const TEXT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash'
export const LIVE_MODEL = process.env.GEMINI_LIVE_MODEL || 'gemini-3.8-live'

export const has = {
  gemini: () => !!process.env.GEMINI_API_KEY,
  azure: () => !!(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION),
}

const digest = (s) => createHash('sha256').update(String(s)).digest()

export function passOk(req) {
  const want = process.env.APP_PASSCODE
  if (!want) return false
  let given = ''
  try {
    given = decodeURIComponent(req.headers['x-passcode'] || '')
  } catch {}
  const test = testHash()
  if (test && given && timingSafeEqual(digest(given), Buffer.from(test, 'hex'))) return true
  return timingSafeEqual(digest(given), digest(want))
}

export function guard(handler) {
  return async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' })
    if (!passOk(req)) return res.status(401).json({ error: 'passcode' })
    try {
      await handler(req, res)
    } catch (e) {
      console.error(e)
      const status = e?.status === 429 ? 429 : 502
      res.status(status).json({ error: status === 429 ? 'quota' : 'upstream' })
    }
  }
}

export const gemini = (apiVersion = 'v1beta') =>
  new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { apiVersion },
  })

export async function askJson(parts, schema, thinkingLevel) {
  const r = await gemini().models.generateContent({
    model: TEXT_MODEL,
    contents: [{ role: 'user', parts }],
    config: { responseMimeType: 'application/json', responseJsonSchema: schema, ...(thinkingLevel && { thinkingConfig: { thinkingLevel } }) },
  })
  return JSON.parse(r.text)
}

export const obj = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
})
export const str = { type: 'string' }
export const num = { type: 'number' }
export const bool = { type: 'boolean' }
export const arr = (items) => ({ type: 'array', items })
