const rows = [
  ['نتيجة', 'He didn\'t even call. That was annoying.', 'He didn\'t even call, *which* was pretty annoying.', 'which هنا تعلّق رأيك على الجملة كلها. أهم رابط يرفع كلامك.'],
  ['نتيجة', 'The place was packed. We left.', 'The place was packed, so we *ended up* leaving.', 'ended up تعني إن الأمر انتهى كذا بدون تخطيط.'],
  ['نتيجة', 'My phone died. I didn\'t call you.', 'My phone died, *that\'s why* I didn\'t call you.', 'السبب أول، ثم that\'s why، ثم النتيجة.'],
  ['سرد', 'I got there late. They had already left.', '*By the time* I got there, they\'d already left.', 'by the time تعني: على ما وصلت. والحدث الأسبق بـ had.'],
  ['عكس', 'I wanna go. I have work tomorrow.', 'I wanna go, but *the thing is*, I have work tomorrow.', 'the thing is تجهّز السامع إن فيه عذر أو مشكلة.'],
  ['عكس', 'I\'m not mad. I\'m just tired.', '*It\'s not that* I\'m mad, I\'m just tired.', 'it\'s not that تنفي التفسير الغلط قبل ما تعطي الصحيح.'],
  ['عكس', 'The food was bad. The night was fun.', 'The food was bad, but *other than that*, it was fun.', 'other than that تعني: غير كذا، الباقي تمام.'],
  ['عكس', 'I thought it was closed. It was open.', 'I thought it was closed, but it *turned out* to be open.', 'turned out للشي اللي طلع غير توقعك.'],
  ['إضافة', 'It\'s cheap. It\'s close to my place.', 'It\'s cheap, *plus* it\'s close to my place.', 'plus بدل moreover و in addition.'],
  ['إضافة', 'He was late. He forgot the tickets.', 'He was late, and *on top of that*, he forgot the tickets.', 'on top of that تعني: وفوق هذا كله.'],
  ['شرط', 'I\'ll come. You have to drive.', 'I\'ll come *as long as* you drive.', 'as long as تعني: بشرط. وبعدها مضارع، مو will.'],
  ['شرط', 'Take a jacket. It might get cold.', 'Take a jacket *in case* it gets cold.', 'in case تعني: احتياط، لو صار.'],
  ['سرد', 'I was sleeping. The phone rang.', 'I was sleeping, and *all of a sudden* the phone rang.', 'all of a sudden بدل suddenly، وهي أطبع في السوالف.'],
  ['سرد', 'I was leaving. He showed up.', 'I was *just about to* leave when he showed up.', 'just about to تعني: كنت على وشك.'],
  ['سرد', 'We waited an hour. They gave us a table.', 'We waited an hour, and *then finally* they gave us a table.', 'then finally تعطي إحساس الانتظار الطويل.'],
  ['سرد', 'He asked for money. I said no.', 'He asked me for money, and *I was like*, no way.', 'I was like تنقل ردك أو شعورك. عامية جداً، مو للمقابلات.'],
  ['رجوع للسالفة', 'I saw my cousin there. I bought the car.', 'I saw my cousin there. *Anyway*, I bought the car.', 'anyway ترجعك للموضوع إذا طلعت عنه.'],
  ['توضيح', 'It\'s not bad. It\'s not for me.', 'It\'s not bad, *it\'s just* not for me.', 'it\'s just تخفف الرفض.'],
  ['توضيح', 'He\'s nice. He talks too much.', 'He\'s nice, *I mean*, he talks too much, but he\'s nice.', 'I mean تعدّل كلامك وأنت تتكلم، وتعطيك وقت تفكر.'],
  ['توضيح', 'He might call, he might not. I\'m going.', 'He might call, he might not. *Either way*, I\'m going.', 'either way تعني: بالحالتين، وتقفل النقاش.'],
]

export const links = rows.map(([kind, choppy, line, tip], i) => ({ id: `link:${i}`, place: 'links', kind, choppy, line, tip }))
export const starters = ['So…', 'And then…', 'The thing is…', 'It turned out…', 'Anyway…']
