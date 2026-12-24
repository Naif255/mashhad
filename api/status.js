import { has, passOk } from './_lib.js'

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.status(200).json({
    locked: !!process.env.APP_PASSCODE,
    ok: passOk(req),
    gemini: has.gemini(),
    azure: has.azure(),
  })
}
