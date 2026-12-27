/** What the Moon sign says about feelings. The same twelve texts as in the full reading
 * (apps/api/src/reader10-plain.ts), so a visitor without a birth time reads nothing that the full chart
 * would later contradict. tools/start-passport.test.mjs keeps both lists equal. */
type T={uk:string;en:string};
const t=(uk:string,en:string):T=>({uk,en});
export const FEELINGS:readonly T[]=[
 t('Почуття у вас гарячі й швидкі: спалахуєте й так само швидко відходите.','Your feelings are hot and fast: you flare up and cool down just as quickly.'),
 t('Почуття у вас рівні й теплі, і вивести вас із рівноваги важко. Вам потрібні затишок, добра їжа й надійні люди.',
  'Your feelings are even and warm, and it is hard to throw you off balance. You need comfort, good food and dependable people.'),
 t('Ви думаєте словами й заспокоюєтесь у розмові. Одноманітність вас виснажує.','You think in words and calm down in conversation. Sameness wears you out.'),
 t('Почуття у вас глибокі, а прив’язаність до дому сильна. Ви дбаєте про інших так само природно, як дихаєте.',
  'Your feelings run deep and your attachment to home is strong. You care for others as naturally as you breathe.'),
 t('У вас горде й щедре серце. Вам треба, щоб вас помічали й цінували, і у відповідь ви грієте всіх навколо.',
  'You have a proud and generous heart. You need to be noticed and valued, and in return you warm everyone around you.'),
 t('Ваш розум усе розкладає по поличках. Ви помічаєте помилку раніше за інших і погано переносите безлад.',
  'Your mind sorts everything onto shelves. You spot the mistake before others and cannot stand a mess.'),
 t('Вам потрібні гармонія й товариство. Ви уникаєте сварок навіть тоді, коли посперечатися було б правильно.',
  'You need harmony and company. You avoid quarrels even when arguing would be right.'),
 t('Ви переживаєте все глибше, ніж показуєте, і нікому не довіряєте наполовину.','You feel everything more deeply than you show and trust no one halfway.'),
 t('Вам легшає в дорозі, у навчанні й у чесній розмові про головне.','You feel better on the road, in study and in an honest talk about what matters.'),
 t('Ви рано навчилися покладатися на себе. Спокій приходить тоді, коли є план і справа.','You learned early to rely on yourself. Calm comes when there is a plan and a task.'),
 t('На почуття ви дивитеся трохи збоку. Свобода й коло однодумців потрібні вам більше, ніж тісна близькість.',
  'You look at feelings slightly from the side. Freedom and like-minded people matter more to you than close intimacy.'),
 t('У вас м’яке й співчутливе серце. Ви вбираєте чужий настрій, тому вам потрібен час наодинці.',
  'You have a soft and compassionate heart. You absorb other people’s moods, so you need time alone.')
];
