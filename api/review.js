import { arr, askJson, bool, guard, has, obj, str } from './_lib.js'

export default guard(async (req, res) => {
  if (!has.gemini()) return res.status(501).json({ error: 'nokey' })
  const { transcript, phrases } = req.body || {}
  if (!Array.isArray(transcript) || !Array.isArray(phrases)) return res.status(400).json({ error: 'input' })
  const text = transcript.map((t) => `${t.who === 'me' ? 'NAIF' : 'OTHER'}: ${t.text}`).join('\n').slice(0, 12000)
  const out = await askJson(
    [
      {
        text: `Transcript of a spoken role play. NAIF is an advanced Saudi speaker whose English tends to sound academic and formal. Skip basic grammar slips; focus on idiom, register and flow. His goal is to sound like a normal American in daily life. The transcript comes from speech recognition, so ignore punctuation, spelling and odd words that are clearly recognition errors.

${text}

Target phrases: ${phrases.map((p) => `"${p}"`).join(', ')}

used: for each target phrase, in the same order, whether NAIF said it or a close variant in a fitting moment.
rewrites: up to 3 things NAIF actually said that a native speaker would not say that way in this situation. said = his words quoted from the transcript. natural = what an American would say. why = short reason in Saudi Arabic dialect. Prefer lines that were too formal, badly ordered, or choppy sentences that should have been linked with a spoken connector like so, the thing is, that's why, plus, anyway. At least one rewrite should be about linking if he had that problem. If his lines were natural, return fewer or none. Never invent a quote.
about: one plain English sentence with what Naif told about himself or his day, for a friend to remember. Empty if nothing.
next: one sentence in Saudi Arabic dialect with the single thing to focus on tomorrow. Direct, no flattery.`,
      },
    ],
    obj({
      used: arr(bool),
      rewrites: arr(obj({ said: str, natural: str, why: str })),
      about: str,
      next: str,
    }),
  )
  res.status(200).json(out)
})
