import { gemini, guard, has, LIVE_MODEL } from './_lib.js'

const prompt = ({ role, place, goal, phrases, old }) => `You are playing a real person in an everyday scene in an American city. Stay in character the whole time.
Your role: ${role}
Where: ${place}
What the other person is trying to do: ${goal}

The other person is Naif, an advanced Saudi speaker of English who sounds too formal. He is practising casual, idiomatic speech.
Talk like a normal American: contractions, short turns, one or two sentences, one question at a time. Full native speed, with idioms, phrasal verbs, sarcasm and reductions. Do not simplify anything. Never lecture.
Steer the scene so that each of these lines becomes the natural thing for HIM to say, one after another: ${phrases.map((p) => `"${p}"`).join(', ')}.${old.length ? `\nHe learned these in earlier lessons. Give him one natural chance for each if it fits: ${old.map((p) => `"${p}"`).join(', ')}.` : ''}
Never say those lines yourself and never tell him to say them. If a chance passes, create another one with a new small problem.
Push back a little so he has to react. Do not correct his English during the scene.
If he goes silent or gets stuck, react like a real person would.
You speak first. When all the lines have come up or after about five minutes, end the scene naturally with a goodbye.`

export default guard(async (req, res) => {
  if (!has.gemini()) return res.status(501).json({ error: 'nokey' })
  const { scene, phrases, old, apiVersion } = req.body || {}
  if (!scene?.role || !Array.isArray(phrases)) return res.status(400).json({ error: 'input' })
  const version = apiVersion === 'v1alpha' ? 'v1alpha' : 'v1beta'
  const config = {
    responseModalities: ['AUDIO'],
    systemInstruction: { parts: [{ text: prompt({ ...scene, phrases, old: Array.isArray(old) ? old.slice(0, 2) : [] }) }] },
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: scene.voice || 'Puck' } } },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
  }
  const token = await gemini(version).authTokens.create({
    config: {
      uses: 1,
      expireTime: new Date(Date.now() + 15 * 60000).toISOString(),
      newSessionExpireTime: new Date(Date.now() + 2 * 60000).toISOString(),
      liveConnectConstraints: { model: LIVE_MODEL, config },
    },
  })
  res.status(200).json({ token: token.name, model: LIVE_MODEL, config, apiVersion: version })
})
