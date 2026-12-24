import { askJson, guard, has, obj, str } from './_lib.js'

export default guard(async (req, res) => {
  if (!has.gemini()) return res.status(501).json({ error: 'nokey' })
  const { transcript } = req.body || {}
  if (!Array.isArray(transcript)) return res.status(400).json({ error: 'input' })
  const text = transcript.slice(-8).map((t) => `${t.who === 'me' ? 'NAIF' : 'OTHER'}: ${String(t.text).slice(0, 500)}`).join('\n')
  const out = await askJson(
    [
      {
        text: `A live phone call. Naif is an advanced Saudi speaker and got stuck on what to say next.

${text}

en: one thing he could say now, 6 to 16 words, exactly how an American would say it to a friend. Two ideas joined with a spoken connector such as but, so, the thing is, plus, honestly. Do not invent personal facts about him; leave the detail open if needed.
ar: its meaning in Saudi Arabic dialect.`,
      },
    ],
    obj({ en: str, ar: str }),
  )
  res.status(200).json(out)
})
