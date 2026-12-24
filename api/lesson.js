import { arr, askJson, guard, has, num, obj, str } from './_lib.js'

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
start, end: seconds of one continuous stretch of 40 to 130 seconds that contains all three phrases.
before: one Arabic sentence with the situation, so he remembers the scene.
phrases: exactly 3 short lines, 3 to 9 words, that people really say in daily life. Prefer phrasal verbs, idiomatic frames, reductions and attitude over simple lines like What should I do. Skip plot jokes, names, insults and sexual content.
  en: the line exactly as spoken, with the stressed words wrapped in asterisks, like "Let's just *order* it to *go*."
  start, end: seconds in the video where that line is spoken, as precise as you can, one decimal.
  who: character who says it.
  ar: natural Saudi Arabic meaning.
  cue: Arabic description of the moment right before the line, without giving away the English.
  formal: the stiff, academic version he might say instead, in English.
  sound: how it really sounds when linked, simple Latin respelling with stressed syllables in capitals.
  swaps: exactly 2 reuses of the same sentence frame in ordinary adult life, not from the show. ar = the Arabic sentence he will translate out loud, en = the natural casual English.
  tip: one Arabic sentence on the hardest sound or link in it for an Arabic speaker.
words: 4 advanced informal expressions or phrasal verbs that describe what happens in the scene. Never simple nouns. en, ar.
scene: a NEW realistic situation from ordinary life in America, different from the clip, where all three phrases fit.
  role: English, who the AI plays. place: English. goal: English, what the learner wants.
  ar: Arabic, tells the learner who he is and what he wants, one or two sentences.`,
      },
    ],
    obj({
      title: str,
      start: num,
      end: num,
      before: str,
      phrases: arr(
        obj({ en: str, start: num, end: num, who: str, ar: str, cue: str, formal: str, sound: str, tip: str, swaps: arr(obj({ ar: str, en: str })) }),
      ),
      words: arr(obj({ en: str, ar: str })),
      scene: obj({ role: str, place: str, goal: str, ar: str }),
    }),
  )
  if (out.phrases?.length < 3) return res.status(502).json({ error: 'upstream' })
  res.status(200).json({ ...out, phrases: out.phrases.slice(0, 3), id: `yt-${videoId}-${Date.now()}`, videoId })
})
