import { arr, askJson, bool, guard, has, obj, str } from './_lib.js'

const PASS = 72

async function azure(audio, text) {
  const params = Buffer.from(
    JSON.stringify({
      ReferenceText: text,
      GradingSystem: 'HundredMark',
      Granularity: 'Phoneme',
      Dimension: 'Comprehensive',
      EnableMiscue: 'True',
      EnableProsodyAssessment: 'True',
    }),
  ).toString('base64')
  const r = await fetch(
    `https://${process.env.AZURE_SPEECH_REGION}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed`,
    {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': process.env.AZURE_SPEECH_KEY,
        'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000',
        'Pronunciation-Assessment': params,
        Accept: 'application/json',
      },
      body: Buffer.from(audio, 'base64'),
    },
  )
  if (!r.ok) throw Object.assign(new Error(`azure ${r.status}`), { status: r.status })
  const d = await r.json()
  const best = d.NBest?.[0]
  if (d.RecognitionStatus !== 'Success' || !best) return { silent: true }
  const s = best.PronunciationAssessment || best
  const words = (best.Words || []).map((w) => {
    const a = w.PronunciationAssessment || w
    return { word: w.Word, score: Math.round(a.AccuracyScore ?? 0), error: a.ErrorType || 'None' }
  })
  return {
    source: 'azure',
    score: Math.round(s.PronScore),
    rhythm: s.ProsodyScore == null ? null : Math.round(s.ProsodyScore),
    close: s.PronScore >= PASS,
    heard: best.Display,
    weak: words.filter((w) => w.error !== 'None' || w.score < 65).map((w) => w.word),
  }
}

async function listen(audio, text) {
  const out = await askJson(
    [
      { inlineData: { mimeType: 'audio/wav', data: audio } },
      {
        text: `A Saudi Arabic speaker with good English is shadowing this American line: "${text}".
Listen to the recording and judge it as a strict but fair American accent coach.
silent: true if there is no intelligible speech.
heard: exactly what you hear, not what was expected.
close: true if an American would understand it instantly and the rhythm and linking are near natural. Not perfection.
weak: up to 2 words from the line that need the most work, spelled as in the line. Empty if none.
tip: one concrete physical or rhythm instruction for the single most useful fix, one sentence in Saudi Arabic dialect, keeping English words in English. If it is already close, say what made it sound natural. No flattery.`,
      },
    ],
    obj({ silent: bool, heard: str, close: bool, weak: arr(str), tip: str }),
  )
  return { source: 'gemini', ...out }
}

export default guard(async (req, res) => {
  const { audio, text } = req.body || {}
  if (!audio || !text || text.length > 200) return res.status(400).json({ error: 'input' })
  if (has.azure()) return res.status(200).json(await azure(audio, text))
  if (has.gemini()) return res.status(200).json(await listen(audio, text))
  res.status(501).json({ error: 'nokey' })
})
