import { arr, askJson, guard, has, obj, str } from './_lib.js'

export default guard(async (req, res) => {
  if (!has.gemini()) return res.status(501).json({ error: 'nokey' })
  const { videoId, at, before } = req.body || {}
  if (!/^[\w-]{11}$/.test(videoId || '') || !(at >= 0 && at < 36000)) return res.status(400).json({ error: 'input' })
  const out = await askJson(
    [
      {
        fileData: { fileUri: `https://www.youtube.com/watch?v=${videoId}`, mimeType: 'video/mp4' },
        videoMetadata: { startOffset: `${Math.max(0, Math.floor(at - 7))}s`, endOffset: `${Math.ceil(at) + 1}s` },
      },
      {
        text: `An advanced Saudi learner was watching this sitcom scene and did not catch what was just said at the end of this clip. Scene, in Arabic: ${String(before || '').slice(0, 400)}
Explain only the last thing said, one or two short lines at most, not the whole clip. All Arabic must be Saudi dialect, short and direct.
en: those exact words.
ar: what they mean here, as a Saudi would say it.
say: how it really sounds when linked, in Arabic letters with short vowels. Use پ for p, ڤ for v, گ for hard g.
why: one short Arabic sentence on why it was hard to catch: a reduction, a link between two words, an idiom or a joke. Keep English words in English.
hard: 1 or 2 chunks that were hard to hear. en, and ar in Arabic letters.`,
      },
    ],
    obj({ en: str, ar: str, say: str, why: str, hard: arr(obj({ en: str, ar: str })) }),
  )
  res.status(200).json(out)
})
