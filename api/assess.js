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

export const accent = (text) => `You are a strict American accent coach with a phonetician's ear. A Saudi man with fluent English is trying to say this line exactly the way an American actor says it: "${text}"
First write down what you actually hear, sound by sound. Do not let the expected line fill in sounds he did not make.

silent: true if there is no intelligible speech.
heard: what came out, respelled so every slip shows, like "I zink you for-GOT my bread". If he said other words, write those.
problems: up to 2, the most noticeable first. Empty if there are none.
  word: the word or chunk from the line.
  did: what he did with it, a few English words. Look for: th said as z, s, t or d; p said as b; v said as f; a rolled r; an extra vowel inside a cluster; a full form where the line has a contraction, such as "I am" for "I'm"; words separated that should run together; every word stressed the same; the wrong word stressed; flat or questioning melody.
  right: the chunk respelled the way it should sound, such as "THINK-yuh" or "drah-pi-doff".
close: true only if an American would hear nothing odd beyond a light accent and it moves at a natural speed. Any problem that changes a sound, drops a contraction or breaks the line apart makes it false.
tip: one short sentence in Saudi Arabic dialect that tells him exactly what to do with his mouth, voice or timing to fix the first problem. Keep English words in English. If close is true, one short phrase on what made it sound natural. No flattery.`

export const shape = obj({ silent: bool, heard: str, problems: arr(obj({ word: str, did: str, right: str })), close: bool, tip: str })

async function listen(audio, text) {
  const out = await askJson(
    [
      { inlineData: { mimeType: 'audio/wav', data: audio } },
      {
        text: accent(text),
      },
    ],
    shape,
    'LOW',
  )
  return { source: 'gemini', ...out, weak: out.problems.map((p) => p.word) }
}

export default guard(async (req, res) => {
  const { audio, text } = req.body || {}
  if (!audio || !text || text.length > 200) return res.status(400).json({ error: 'input' })
  if (has.azure()) return res.status(200).json(await azure(audio, text))
  if (has.gemini()) return res.status(200).json(await listen(audio, text))
  res.status(501).json({ error: 'nokey' })
})
