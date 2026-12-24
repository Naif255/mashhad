import { accent, shape } from './assess.js'
import { gemini, guard } from './_lib.js'

export default guard(async (req, res) => {
  const { list, audio, text, model, thinking } = req.body
  if (list) {
    const out = []
    for await (const m of await gemini().models.list()) out.push(`${m.name} ${m.supportedActions || ''}`)
    return res.status(200).json(out)
  }
  const t = Date.now()
  try {
    const r = await gemini().models.generateContent({
      model,
      contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: audio } }, { text: accent(text) }] }],
      config: { responseMimeType: 'application/json', responseJsonSchema: shape, ...(thinking && { thinkingConfig: { thinkingLevel: thinking } }), httpOptions: { retryOptions: { attempts: 1 } } },
    })
    res.status(200).json({ ms: Date.now() - t, out: JSON.parse(r.text), think: r.usageMetadata?.thoughtsTokenCount })
  } catch (e) {
    res.status(200).json({ ms: Date.now() - t, error: String(e.message).slice(0, 300) })
  }
})
