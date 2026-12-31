/** Posts written by hand for one date and time. They take the place of the article in that slot, so nothing else goes out then.
 * Only texts the owner has approved belong here. Pictures: tools/social/pictures. */
const horoscope={uk:'Гороскоп для вашого знака',en:'The horoscope for your sign'};
export const SPECIAL={
'2026-12-31 19:00':{picture:'new-year.jpg',path:'horoscope',label:horoscope,
 uk:`<b>23:59. Що зараз робить кожен знак</b>

♈ Овен уже відкрив шампанське, бо чекати нудно.
♉ Телець доїдає олів’є, щоб нічого не лишилося в старому році.
♊ Близнюки пишуть привітання в сім чатів одразу.
♋ Рак обіймає всіх по черзі.
♌ Лев шукає найкраще світло для фото.
♍ Діва перевіряє, чи не поспішає годинник.
♎ Терези не можуть вибрати бажання.
♏ Скорпіон уже загадав, але нікому не скаже.
♐ Стрілець планує, де зустрічатиме 2028-й.
♑ Козоріг склав план на рік іще в листопаді.
♒ Водолій святкує по-своєму, і ніхто не здивований.
♓ Риби вже плачуть. Від щастя.

А ви себе впізнали? З Новим роком! 🎄`,
 en:`<b>23:59. What each sign is doing right now</b>

♈ Aries has already popped the champagne, because waiting is boring.
♉ Taurus is finishing the salad so that nothing is left in the old year.
♊ Gemini is texting seven group chats at once.
♋ Cancer is hugging everyone in turn.
♌ Leo is looking for the best light for a photo.
♍ Virgo is checking whether the clock is fast.
♎ Libra can’t decide on a wish.
♏ Scorpio has made one and won’t tell a soul.
♐ Sagittarius is planning where to meet 2028.
♑ Capricorn had the year planned back in November.
♒ Aquarius is celebrating in their own way, and nobody is surprised.
♓ Pisces is already crying. Happy tears.

Did you recognise yourself? Happy New Year! 🎄`}};
/** On a holiday the evening belongs to it: an article on the subject goes before the sky and before anything newer. Month and day → English title or lead. */
export const HOLIDAYS={'12-31':/new year|last evening of december/i,'01-01':/new year|tarot spread|20\d\d will/i,'02-14':/valentine|\blove\b|couple|\bmatch\b/i,'12-24':/christmas/i,'12-25':/christmas/i};
