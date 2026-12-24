const L = (stem, rest, idea) => ({ stem, rest, idea })

export const extra = {
  suit: {
    say: ['يُو نُو وَت جَس هِت مي؟', 'واي شُدِت جَس سِت إن ذَ كلازِت؟', 'آل دراپِدوف', 'آي وَنَّ سي هاوِت فِتس', 'كانت گِدَ بِدَر ديل ذان ذات'],
    hard: [[], [['closet', 'كلازِت']], [['drop it off', 'دراپِدوف']], [['fits', 'فِتس']], [['better', 'بِدَر']]],
    links: [
      L('*So* this comedian Jerry can\'t stand', 'walks up to him at the diner.', 'كوميدي ما يطيقه جيري يجيه بالمطعم'),
      L('*The thing is*,', 'he\'s got a brand-new suit that doesn\'t fit him anymore.', 'عنده بدلة جديدة ما عادت تجي عليه'),
      L('Jerry doesn\'t really want it, *but*', 'he ends up taking it anyway.', 'آخرتها أخذها'),
      L('*And then it turns out*', 'the suit isn\'t really free. The guy wants dinner.', 'البدلة مو ببلاش، يبي عشاء'),
    ],
  },
  thief: {
    say: ['وَدَواي سَي إفي پِكسَپ؟', 'كَن آي أسكيو أَ كْوِستشَن؟', 'دِدجو ستيل ماي كار؟', 'وَدَر يو گَنَ دو وِذِت؟', 'ذِن كَن آي هاڤِت باك؟'],
    hard: [[['picks up', 'پِكسَپ']], [['question', 'كْوِستشَن']], [['did you', 'دِدجو']], [['with it', 'وِذِت']], [['have it', 'هاڤِت']]],
    links: [
      L('*So* somebody stole Jerry\'s car,', 'and there was a phone in it.', 'وكان فيها تلفون'),
      L('*Instead of* calling the police,', 'he calls the thief.', 'دق على الحرامي'),
      L('*The weird part is*,', 'the thief picks up and admits it.', 'الحرامي رد واعترف'),
      L('Jerry asks for the car back, *and of course*', 'the guy says no.', 'قال له لا'),
    ],
  },
  soupline: {
    say: ['آم نات لِدِنگ يو كَدِن لاين', 'إف هي كاتشِز أَس، ويَر دَن', 'جَس فَرگِدِت. لِدِت گو', 'آي ثِنك يو فَرگات ماي بْرِد', 'إڤريوَن إن فرَنتَ مي گات فري بْرِد'],
    hard: [[['letting', 'لِدِنگ'], ['cut in', 'كَدِن']], [['catches', 'كاتشِز']], [['forget it', 'فَرگِدِت']], [['think', 'ثِنك'], ['bread', 'بْرِد']], [['everyone', 'إڤريوَن']]],
    links: [
      L('There\'s this place with amazing soup, *but*', 'the owner is insane about his rules.', 'صاحب المحل مهووس بقوانينه'),
      L('*As long as* you order right,', 'you\'re fine.', 'أمورك طيبة'),
      L('*Even though* Jerry begs him to drop it,', 'George complains about his bread anyway.', 'جورج يتشكى على خبزه برضه'),
      L('*Long story short*,', 'he ends up with no soup at all.', 'آخرتها بدون شوربة'),
    ],
  },
  pen: {
    say: ['وِردجو گِدِت؟', 'يو دِدنت هافتَ تَيكِت', 'شيز گَنَ مَيكَ بِگ ديل آودَڤ إڤريثِنگ', 'هي توكس أَباودِت أول ذَ تايم', 'هي گوز آنَنآن أَباودِت'],
    hard: [[['where\'d you', 'وِردجو']], [['have to', 'هافتَ']], [['out of', 'آودَڤ'], ['everything', 'إڤريثِنگ']], [['about it', 'أَباودِت']], [['on and on', 'آنَنآن']]],
    links: [
      L('Jerry says he likes this guy\'s pen, *and right away*', 'the guy insists he take it.', 'الرجال يصرّ يعطيه إياه'),
      L('Jerry keeps saying no, *but eventually*', 'he gives in.', 'استسلم'),
      L('*The second* the guy leaves,', 'his mom loses it.', 'أمه تنفجر'),
      L('*Apparently*,', 'the guy loves that pen more than anything.', 'الرجال يحب القلم أكثر من أي شي'),
    ],
  },
  takeout: {
    say: ['وي شُدَڤ لِفت إرلير', 'لِتس جَس توردَر إت تَ گو', 'وِر دو يو ثِنك يُر گوِنگ؟', 'وِل، وَت دو يو سَجِست؟', 'بِسايدز، إتس إن ذي آپَزِت دِرِكشَن'],
    hard: [[['should\'ve', 'شُدَڤ'], ['earlier', 'إرلير']], [['just order', 'جَس توردَر']], [['think', 'ثِنك']], [['suggest', 'سَجِست']], [['opposite', 'آپَزِت'], ['direction', 'دِرِكشَن']]],
    links: [
      L('They\'re starving, *plus*', 'their movie\'s about to start.', 'الفيلم قرّب يبدأ'),
      L('*Every time* someone has an idea,', 'somebody else shoots it down.', 'واحد ثاني يرفضها'),
      L('They could go get burgers, *except*', 'it\'s in the opposite direction.', 'بس المكان بالجهة الثانية'),
      L('*So basically*,', 'they just stand there getting hungrier.', 'واقفين وجوعهم يزيد'),
    ],
  },
  reservation: {
    say: ['وي راناودَ كارز', 'ذاتس واي يو هاڤ ذَ رِزَرڤَيشَن', 'يو نو هاو تَ تَيك ذَ رِزَرڤَيشَن', 'يو جَس دون نو هاو تَ هولد ذَ رِزَرڤَيشَن', 'ذِرز نَثِنگ وي كِن دو'],
    hard: [[['ran out of', 'راناودَ']], [['reservation', 'رِزَرڤَيشَن']], [['reservation', 'رِزَرڤَيشَن']], [['don\'t know', 'دون نو']], [['nothing', 'نَثِنگ']]],
    links: [
      L('Jerry reserved a car, *but when he gets there*,', 'there\'s nothing left.', 'ما بقى شي'),
      L('They have his name, *which makes it*', 'even worse.', 'أسوأ بعد'),
      L('He goes off on her *because*', 'holding the car is the whole point.', 'حفظ السيارة هو أصل السالفة'),
      L('*In the end*,', 'he settles for a smaller one.', 'رضى بوحدة أصغر'),
    ],
  },
  discount: {
    say: ['يو نو وَتشو أودَ دو؟', 'وَدَواي هافتَ دو؟', 'يو جَس گادَ مِنشَن ماي نَيم', 'ذات گاي أوز مي بِگ تايم', 'آم گَنَ گو داون ذِر وِذيو'],
    hard: [[['what you', 'وَتشو'], ['ought to', 'أودَ']], [['have to', 'هافتَ']], [['mention', 'مِنشَن']], [['owes', 'أوز']], [['with you', 'وِذيو']]],
    links: [
      L('George lost his glasses, *so*', 'Kramer sends him to a friend for a discount.', 'كريمر يرسله لصاحبه عشان خصم'),
      L('*All he has to do is*', 'mention Kramer\'s name.', 'يقول إنه من طرف كريمر'),
      L('He does exactly that, *and still*', 'he pays full price.', 'برضه دفع السعر كامل'),
      L('Kramer takes it personally, *so now*', 'he\'s going down there himself.', 'بيروح لهم بنفسه'),
    ],
  },
  mood: {
    say: ['آم إكسپِكتِنگ أَ كول', 'أَڤ كورس آم نات', 'آم نادِن ذَ مود', 'آي كانت گودَ باد موڤي باي مايسِلف', 'لِتس جَس گِداودَ هير'],
    hard: [[['expecting', 'إكسپِكتِنگ']], [['of course', 'أَڤ كورس']], [['not in', 'نادِن']], [['myself', 'مايسِلف']], [['get out of', 'گِداودَ']]],
    links: [
      L('George is waiting for a call, *but*', 'they yell out the wrong name.', 'نادوا اسم غلط'),
      L('*By the time* he finds out,', 'she\'s already hung up.', 'كانت قفلت الخط'),
      L('The other two could still see the movie, *except that*', 'nobody\'s in the mood anymore.', 'بس ما عاد لأحد خلق'),
      L('*After all that waiting*,', 'they just give up and leave.', 'استسلموا وطلعوا'),
    ],
  },
  meal: {
    say: ['آل سَيڤ ذَ ميل فَر أَنَذَر تايم', 'آم نات ذات هَنگري', 'يُر سَپوستَ باي مي أَ ميل', 'آم نات ستاپِنگ يو فرَم إيدِنگ', 'هو تولدجو تَ هاڤَ هات دوگ؟'],
    hard: [[['another', 'أَنَذَر']], [['hungry', 'هَنگري']], [['supposed to', 'سَپوستَ']], [['eating', 'إيدِنگ']], [['told you', 'تولدجو']]],
    links: [
      L('Jerry owes him a meal, *so*', 'he takes him out to get it over with.', 'عزمه عشان يخلص منها'),
      L('*But instead of* ordering real food,', 'the guy gets soup.', 'طلب شوربة'),
      L('*According to him*,', 'soup doesn\'t count as a meal.', 'الشوربة ما تنحسب وجبة'),
      L('*Which means*', 'Jerry has to take him out all over again.', 'جيري لازم يعزمه من جديد'),
    ],
  },
  darkness: {
    say: ['آي ثِنك إت وُد بي فَر ذَ بِست', 'آي دون نو وَتَ سَي', 'آي سَپوز آي كُد', 'آي كِن بِرلي سي يو', 'يُر فريكِنگ مي آوت'],
    hard: [[['think', 'ثِنك']], [['what to', 'وَتَ']], [['suppose', 'سَپوز']], [['barely', 'بِرلي']], [['freaking', 'فريكِنگ']]],
    links: [
      L('Kramer gave back the keys, *and now*', 'he\'s acting like he\'s been set free.', 'كأنه تحرر'),
      L('He tells George *that basically*', 'his whole life is depressing.', 'حياته كلها كئيبة'),
      L('*At first* George just listens, *but then*', 'he gets creeped out.', 'خاف وتوتر'),
      L('*Meanwhile*,', 'Jerry wants his own spare keys back.', 'جيري يبي مفاتيحه الاحتياطية'),
    ],
  },
  keys: {
    say: ['ذاتس رِدِكيَلَس', 'آي جَس سِد ذَ سَيم ثِنگ تَ يو', 'فِرستَڤول، يُر نات إيڤِن سَپوستَ هاڤ ذوز', 'سو تِكنِكلي، ذوز آر ماي كيز', 'هاو دِداي مِس ذات؟'],
    hard: [[['ridiculous', 'رِدِكيَلَس']], [['same thing', 'سَيم ثِنگ']], [['first of all', 'فِرستَڤول'], ['supposed to', 'سَپوستَ']], [['technically', 'تِكنِكلي']], [['did I', 'دِداي']]],
    links: [
      L('Everybody has somebody else\'s keys, *so*', 'nobody knows who should give what to whom.', 'محد يدري مين يعطي مين'),
      L('*If* you give me mine, *then*', 'I have to give you yours.', 'لازم أعطيك حقك'),
      L('They keep going in circles *until*', 'it suddenly makes sense.', 'فجأة تنفهم'),
      L('*The funny thing is*,', 'none of it really mattered.', 'ولا شي منها كان مهم'),
    ],
  },
  dwayne: {
    say: ['وَت إز گوِنگ آن هير؟', 'هو سِد إنيثِنگ أَباودَ دِسكاونت؟', 'هاو كْوِكلي وي فَرگِت', 'يو أو مي، بَدي', 'جَس پُت ذات ثِنگ أَوَي'],
    hard: [[['going on', 'گوِنگ آن']], [['anything', 'إنيثِنگ'], ['discount', 'دِسكاونت']], [['quickly', 'كْوِكلي']], [['owe', 'أو'], ['buddy', 'بَدي']], [['away', 'أَوَي']]],
    links: [
      L('George didn\'t get the discount, *so*', 'Kramer goes back with him.', 'كريمر رجع معه'),
      L('Dwayne acts like he forgot, *even though*', 'he owes Kramer a huge favor.', 'عليه جميل كبير لكريمر'),
      L('Kramer won\'t let it go *until*', 'the guy caves.', 'لين استسلم الرجال'),
      L('*On top of that*,', 'he embarrasses him in front of everyone.', 'أحرجه قدام الكل'),
    ],
  },
  nosharing: {
    say: ['هاو دَزي دو إت؟', 'واي كانت وي شِر؟', 'آي تولدجو نات تَ سَي إنيثِنگ', 'دو يو هير يُرسِلف؟', 'آي گادَ گو باك ذِر أن تراي أَگِن'],
    hard: [[['does he', 'دَزي']], [['share', 'شِر']], [['told you', 'تولدجو'], ['anything', 'إنيثِنگ']], [['yourself', 'يُرسِلف']], [['gotta', 'گادَ'], ['again', 'أَگِن']]],
    links: [
      L('George got kicked out, *meanwhile*', 'Jerry\'s enjoying his soup.', 'جيري مستمتع بشوربته'),
      L('He just wants a taste, *but*', 'Jerry won\'t share.', 'جيري ما يبي يعطيه'),
      L('*It\'s not like* Jerry didn\'t warn him,', 'he told him not to say a word.', 'قال له لا تتكلم'),
      L('*Either way*,', 'George is going back to try again.', 'جورج بيرجع يجرب'),
    ],
  },
  suitback: {
    say: ['كَن آي سْكْويز إن؟', 'آي ترايد تَ دو ذات', 'ذِس كَمپليتس ذَ ترانزاكشَن', 'آيڤ بِن دوِنگ سَم ثِنكِنگ', 'آي گَيڤِدَوَي'],
    hard: [[['squeeze', 'سْكْويز']], [['tried', 'ترايد']], [['completes', 'كَمپليتس'], ['transaction', 'ترانزاكشَن']], [['thinking', 'ثِنكِنگ']], [['gave it away', 'گَيڤِدَوَي']]],
    links: [
      L('Jerry thinks they\'re even, *but*', 'the guy shows up again.', 'طلع له مرة ثانية'),
      L('He had soup and a sandwich, *so*', 'Jerry says that counts as a meal.', 'جيري يقول تنحسب وجبة'),
      L('*Out of nowhere*,', 'the guy wants his suit back.', 'يبي بدلته ترجع'),
      L('*The problem is*,', 'Jerry already gave it away.', 'جيري عطاها أحد ثاني'),
    ],
  },
}

export const meaning = {
  so: 'فـ، عشان كذا', 'the thing is': 'بس المشكلة إن', but: 'بس', 'and then it turns out': 'وبعدين طلع إن', 'instead of': 'بدل ما',
  'the weird part is': 'الغريب إن', 'and of course': 'وطبعاً', 'as long as': 'طالما', 'even though': 'مع إن', 'long story short': 'الزبدة',
  'and right away': 'وعلى طول', 'but eventually': 'بس بالأخير', 'the second': 'أول ما', apparently: 'على ما يبدو', plus: 'وفوق كذا',
  'every time': 'كل ما', except: 'بس، إلا إن', 'so basically': 'يعني باختصار', 'but when he gets there': 'بس يوم وصل', 'which makes it': 'وهذا يخليها',
  because: 'لأن', 'in the end': 'بالنهاية', 'all he has to do is': 'كل اللي عليه إنه', 'and still': 'ومع ذلك', 'so now': 'فالحين',
  'by the time': 'على ما', 'except that': 'إلا إن', 'after all that waiting': 'بعد كل هالانتظار', 'but instead of': 'بس بدل ما', 'according to him': 'على كلامه',
  'which means': 'وهذا يعني', 'and now': 'والحين', 'that basically': 'إنه يعني', 'at first': 'بالبداية', 'but then': 'بس بعدين', meanwhile: 'وفي نفس الوقت',
  if: 'لو', then: 'أجل', until: 'لين', 'the funny thing is': 'المضحك إن', 'on top of that': 'وفوق هذا كله', 'it\'s not like': 'مو كأن',
  'either way': 'بالحالتين', 'out of nowhere': 'فجأة وبدون مقدمات', 'the problem is': 'المشكلة إن',
}
export const linkWords = (stem) => stem.split('*').filter((_, i) => i % 2).map((x) => [x, meaning[x.toLowerCase()]])

export const apart = {
  suit: [
    ['There\'s this comedian Jerry can\'t stand.', 'He walks up to him at the diner.'],
    ['He has a brand-new suit.', 'It doesn\'t fit him anymore.'],
    ['Jerry doesn\'t really want it.', 'He takes it.'],
    ['The suit looks free.', 'The guy wants dinner for it.'],
  ],
  thief: [
    ['Somebody stole Jerry\'s car.', 'There was a phone in it.'],
    ['He doesn\'t call the police.', 'He calls the thief.'],
    ['The thief picks up.', 'He admits it.'],
    ['Jerry asks for the car back.', 'The guy says no.'],
  ],
  soupline: [
    ['This place has amazing soup.', 'The owner is insane about his rules.'],
    ['You order right.', 'You\'re fine.'],
    ['Jerry begs him to drop it.', 'George complains about his bread.'],
    ['A lot happens.', 'He ends up with no soup.'],
  ],
  pen: [
    ['Jerry says he likes the pen.', 'The guy insists he take it.'],
    ['Jerry keeps saying no.', 'He gives in.'],
    ['The guy leaves.', 'His mom loses it.'],
    ['I heard something.', 'The guy loves that pen.'],
  ],
  takeout: [
    ['They\'re starving.', 'Their movie\'s about to start.'],
    ['Someone has an idea.', 'Somebody else shoots it down.'],
    ['They could go get burgers.', 'It\'s in the opposite direction.'],
    ['Nobody decides anything.', 'They stand there getting hungrier.'],
  ],
  reservation: [
    ['Jerry reserved a car.', 'There\'s nothing left.'],
    ['They have his name.', 'That\'s even worse.'],
    ['He goes off on her.', 'Holding the car is the whole point.'],
    ['He argues for a while.', 'He settles for a smaller one.'],
  ],
  discount: [
    ['George lost his glasses.', 'Kramer sends him to a friend.'],
    ['It\'s easy.', 'He mentions Kramer\'s name.'],
    ['He does exactly that.', 'He pays full price.'],
    ['Kramer takes it personally.', 'He\'s going down there himself.'],
  ],
  mood: [
    ['George is waiting for a call.', 'They yell out the wrong name.'],
    ['He finds out.', 'She already hung up.'],
    ['The other two could still see the movie.', 'Nobody\'s in the mood.'],
    ['They waited a long time.', 'They give up and leave.'],
  ],
  meal: [
    ['Jerry owes him a meal.', 'He takes him out.'],
    ['The guy doesn\'t order real food.', 'He gets soup.'],
    ['He has his own opinion.', 'Soup doesn\'t count as a meal.'],
    ['The soup didn\'t count.', 'Jerry has to take him out again.'],
  ],
  darkness: [
    ['Kramer gave back the keys.', 'He acts like he\'s been set free.'],
    ['He talks to George about his life.', 'He says it\'s depressing.'],
    ['George just listens.', 'He gets creeped out.'],
    ['Kramer is talking to George.', 'Jerry wants his spare keys back.'],
  ],
  keys: [
    ['Everybody has somebody else\'s keys.', 'Nobody knows who gives what to whom.'],
    ['You give me mine.', 'I have to give you yours.'],
    ['They keep going in circles.', 'It suddenly makes sense.'],
    ['It\'s kind of funny.', 'None of it really mattered.'],
  ],
  dwayne: [
    ['George didn\'t get the discount.', 'Kramer goes back with him.'],
    ['Dwayne acts like he forgot.', 'He owes Kramer a huge favor.'],
    ['Kramer won\'t let it go.', 'The guy caves.'],
    ['Kramer gets what he wants.', 'He embarrasses him in front of everyone.'],
  ],
  nosharing: [
    ['George got kicked out.', 'Jerry\'s enjoying his soup.'],
    ['He just wants a taste.', 'Jerry won\'t share.'],
    ['Jerry warned him.', 'He told him not to say a word.'],
    ['Maybe it works, maybe it doesn\'t.', 'George is going back to try again.'],
  ],
  suitback: [
    ['Jerry thinks they\'re even.', 'The guy shows up again.'],
    ['He had soup and a sandwich.', 'Jerry says that\'s a meal.'],
    ['Nobody expected this.', 'The guy wants his suit back.'],
    ['He wants the suit.', 'Jerry already gave it away.'],
  ],
}
