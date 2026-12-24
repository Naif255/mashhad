import { get } from './store.js'

export async function call(path, body) {
  const r = await fetch(`/api/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'x-passcode': encodeURIComponent(get().pass) },
    ...(body && { body: JSON.stringify(body) }),
  })
  const data = await r.json().catch(() => null)
  if (!r.ok || !data) throw new Error(data?.error || 'network')
  return data
}

const messages = {
  passcode: 'الرمز غلط. افتح الإعدادات واكتبه من جديد.',
  quota: 'خلص حد الاستخدام المجاني لهالوقت. جرّب بعد شوي.',
  nokey: 'مفتاح الذكاء الاصطناعي مو مضاف في Vercel.',
  url: 'الرابط مو رابط يوتيوب.',
  mic: 'المايك مقفول. اسمح للموقع باستخدام المايك من إعدادات المتصفح.',
  silent: 'ما انسمع شي. قرّب من المايك وسجّل مرة ثانية.',
}
export const explain = (e) =>
  messages[e?.message] || 'ما وصل رد من الخدمة. تأكد من النت وجرّب مرة ثانية.'
