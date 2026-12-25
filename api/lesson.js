import { arr, askJson, guard, has, num, obj, str, TEXT_MODEL } from './_lib.js'

const ID = /(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/

export default guard(async (req, res) => {
  if (!has.gemini()) return res.status(501).json({ error: 'nokey' })
  const videoId = ID.exec(req.body?.url || '')?.[1]
  if (!videoId) return res.status(400).json({ error: 'url' })
  const out = await askJson(
    [
      { fileData: { fileUri: `https://www.youtube.com/watch?v=${videoId}`, mimeType: 'video/mp4' } },
      {
        text: `Build one short speaking lesson from this sitcom clip for an advanced Saudi learner. He can talk for an hour, his vocabulary is large, but he sounds academic. He wants the casual idiomatic English that native speakers use. Never teach anything an upper-intermediate learner already uses.
All Arabic must be Saudi dialect, short and direct.

title: Arabic title of the moment, 2 to 5 words.
start, end: seconds of one continuous stretch of 45 to 110 seconds that contains all five phrases.
before: one or two Arabic sentences with the situation, so he remembers the scene. Name the characters.
phrases: exactly 5 lines in the order they are spoken, 3 to 9 words, that people really say in daily life. Prefer phrasal verbs, idiomatic frames, reductions and attitude. Skip plot jokes, names, insults and sexual content.
  en: the line exactly as spoken, with the stressed words wrapped in asterisks, like "Let's just *order* it to *go*."
  start, end: seconds in the video where that line is spoken, as precise as you can, one decimal.
  ar: natural Saudi Arabic meaning.
  cue: one short Arabic sentence with the moment right before the line, without giving away the English.
  tip: one short Arabic sentence, the one thing to watch when saying it, or when to use it.
  say: how the whole line really sounds when linked, written in Arabic letters with short vowels. Use پ for p, ڤ for v, گ for hard g.
  hard: the 1 or 2 hardest words or linked chunks for an Arabic speaker. en, and ar in Arabic letters.
links: exactly 4 lines that retell this scene in order as one story, in your own words. Each line uses a spoken connector.
  stem: the English opening with the connector wrapped in asterisks, like "*The thing is*,"
  rest: the English ending of that line.
  idea: Arabic meaning of the ending only.
  a, b: the same content as two short separate English sentences without the connector, the choppy way a learner would say it.`,
      },
    ],
    obj({
      title: str,
      start: num,
      end: num,
      before: str,
      phrases: arr(obj({ en: str, start: num, end: num, ar: str, cue: str, tip: str, say: str, hard: arr(obj({ en: str, ar: str })) })),
      links: arr(obj({ stem: str, rest: str, idea: str, a: str, b: str })),
    }),
    TEXT_MODEL,
  )
  if (out.phrases?.length < 3) return res.status(502).json({ error: 'upstream' })
  res.status(200).json({ ...out, phrases: out.phrases.slice(0, 5).sort((a, b) => a.start - b.start), id: `yt-${videoId}-${Date.now()}`, videoId })
})
