const data = {
  'soup-suit': [
    [['ليش يقعد مركون بالكراج؟', 'Why should it just sit in the garage?'], ['ليش تقعد فلوسك مركونة بالبنك؟', 'Why should your money just sit in the bank?']],
    [['بمر على أمي وأنزّل لها الأغراض.', "I'll drop the stuff off at my mom's."], ['تنزّلني عند المطار؟', 'Can you drop me off at the airport?']],
    [['ما بتلقى قهوة أحسن من كذا.', "Can't get better coffee than that."], ['ما فيه أسهل من كذا.', "Can't get any easier than that."]],
  ],
  'soup-meal': [
    [['المفروض تكون هنا من ساعة.', "You were supposed to be here an hour ago."], ['المفروض ما أقول لأحد.', "I'm not supposed to tell anyone."]],
    [['خلّ السالفة لوقت ثاني.', 'Save the story for another time.'], ['بخلي الحلى لبعدين.', "I'll save dessert for later."]],
    [['ما أحد ماسكك، رح.', "I'm not stopping you from leaving."], ['وش اللي مانعك تقدّم؟', "What's stopping you from applying?"]],
  ],
  reservation: [
    [['خلص صبري.', 'I ran out of patience.'], ['قرّبت تخلص حججنا.', "We're running out of excuses."]],
    [['عشان كذا أصلاً الواحد يسوي نسخة احتياطية.', "That's why you have a backup."], ['عشان كذا أنا ما أسلّف أحد.', "That's why I don't lend people money."]],
    [['تعرف تتكلم، بس ما تعرف تسمع.', "You know how to talk, you just don't know how to listen."], ['بس ما يعرف متى يسكت.', "He just doesn't know when to stop."]],
  ],
  'car-phone': [
    [['وش أقول لو سألوني عن الراتب؟', 'What do I say if they ask about salary?'], ['وش أسوي لو ما جا؟', "What do I do if he doesn't show up?"]],
    [['شكلك نمت زين.', 'Sounds like you got some good sleep.'], ['شكلها كانت ليلة مجنونة.', 'Sounds like it was a crazy night.']],
    [['بس فيه شي واحد يقلقني.', "Well, there is one thing that worries me."], ['بس فيه شرط صغير.', 'Well, there is one little catch.']],
  ],
  'the-pen': [
    [['ما كان لازم تجي.', "You didn't have to come."], ['ما كان لازم تقولها كذا.', "You didn't have to say it like that."]],
    [['لا تكبّر السالفة.', "Don't make a big deal out of it."], ['ليش مكبّرها كذا؟', 'Why are you making such a big deal out of this?']],
    [['قعد يعيد ويزيد عن سيارته.', 'He went on and on about his car.'], ['أقدر أتكلم عن هالمسلسل للصبح.', 'I could go on and on about this show.']],
  ],
  'kramer-discount': [
    [['تدري وش المفروض نسوي؟ نفتحها سوا.', 'You know what we ought to do? Open it together.'], ['المفروض تكشف على هذا.', 'You ought to get that checked out.']],
    [['بس لازم تصبر شوي.', 'You just gotta be patient.'], ['بس لازم تطفيه وتشغله.', 'You just gotta turn it off and on again.']],
    [['لك علي جميل كبير.', 'I owe you big time.'], ['لي عليك قهوة.', 'You owe me a coffee.']],
  ],
  'chinese-restaurant': [
    [['خلنا نلغيها وبس.', "Let's just call it off."], ['خلنا نحسبها تعادل وبس.', "Let's just call it a tie."]],
    [['أمشي ولا أركب معه.', "I'd rather walk than ride with him."], ['أفضّل نتكلم وجه لوجه.', "I'd rather talk face to face."]],
    [['مالي خلق أتهاوش.', "I'm not in the mood to argue."], ['لي خلق على شي حلو.', "I'm in the mood for something sweet."]],
  ],
  'the-keys': [
    [['الهدوء هنا موترني.', "The silence in here is freaking me out."], ['لا تتوتر، بس شكلي مسحت الملف.', "Don't freak out, but I think I deleted the file."]],
    [['أول شي، أنت أصلاً مو معزوم.', "First of all, you weren't even invited."], ['أول شي، هذي مو حتى سيارتي.', "First of all, that's not even my car."]],
    [['كيف ما لاحظت اللوحة؟', 'How did I miss the sign?'], ['كيف فاتك مية رسالة؟', 'How did you miss a hundred messages?']],
  ],
  'parking-garage': [
    [['وش شايفين نفسهم؟', 'Who do they think they are?'], ['من تحسب نفسك تكلمني كذا؟', 'Who do you think you are, talking to me like that?']],
    [['عندك مشكلة مع طريقة سواقتي؟', 'You got a problem with my driving?'], ['ما عندي مشكلة أنتظر.', "I got no problem with waiting."]],
    [['كنت داري إنك بتقول كذا.', 'I knew you were gonna say that.'], ['كنت داري إنه بيسحب.', 'I knew he was gonna bail.']],
  ],
}

export const swapsFor = (lesson) =>
  lesson.phrases.flatMap((p, i) =>
    (p.swaps?.map((x) => [x.ar, x.en]) || data[lesson.id]?.[i] || []).map(([lineAr, line], n) => ({
      id: `${lesson.id}:${i}:${n}`,
      lineAr,
      line,
      model: p.en,
    })),
  )
