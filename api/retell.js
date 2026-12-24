import { askJson, bool, guard, has, obj, str } from './_lib.js'

export default guard(async (req, res) => {
  if (!has.gemini()) return res.status(501).json({ error: 'nokey' })
  const { audio, before } = req.body || {}
  if (!audio) return res.status(400).json({ error: 'input' })
  const out = await askJson(
    [
      { inlineData: { mimeType: 'audio/wav', data: audio } },
      {
        text: `A Saudi man with good but formal English is retelling a sitcom scene, as if telling a friend. The recording is several short takes joined together. Scene, in Arabic: ${String(before || '').slice(0, 500)}
silent: true if there is no intelligible speech.
said: what he actually said, transcribed faithfully.
natural: the same story with the same facts, told the way an American would tell a friend. Clear order: who and where, what happened, the funny part. 2 to 4 short spoken sentences, contractions, everyday words. Join choppy sentences with spoken connectors such as so, and then, the thing is, it turned out, anyway, that's why, plus. Never therefore, moreover, furthermore. Add no facts he did not say.
fix: one sentence in Saudi Arabic dialect naming the single most useful change. Linking between his sentences comes first if they were choppy or joined only with and, then order, then wording, quoting his English words. Direct, no flattery.`,
      },
    ],
    obj({ silent: bool, said: str, natural: str, fix: str }),
  )
  res.status(200).json(out)
})
