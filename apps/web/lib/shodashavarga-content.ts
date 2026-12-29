/** The public guide to the sixteen divisional charts: one plain entry per chart.
 * Every example is a real placement: tools/varga-guide.test.mjs recalculates it with the site's own engine.
 * `holds` is how long the Ascendant of the chart keeps its sign on average (a D1 sign takes about two hours). */
export type VargaLocale='uk'|'en';
type Text=Record<VargaLocale,string>;
export const SHODASHAVARGA_DIVISIONS=[1,2,3,4,7,9,10,12,16,20,24,27,30,40,45,60] as const;
export type VargaExample={planet:'Sun'|'Moon'|'Mars'|'Mercury'|'Jupiter'|'Venus'|'Saturn';sign:number;degree:number;to:number};
export type VargaEntry={division:number;name:Text;theme:Text;part:Text;holds:Text;what:Text;how:Text;example:VargaExample|null;exampleText:Text};
/** Every example stands at this many minutes of its degree, away from the edge of a part. */
export const EXAMPLE_MINUTES=12;
const PLANET:Record<VargaExample['planet'],string>={Sun:'Сонце',Moon:'Місяць',Mars:'Марс',Mercury:'Меркурій',Jupiter:'Юпітер',Venus:'Венера',Saturn:'Сатурн'};
const OF=['Овна','Тельця','Близнюків','Рака','Лева','Діви','Терезів','Скорпіона','Стрільця','Козорога','Водолія','Риб'];
const SIGN=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
export function exampleLine(v:VargaEntry,lang:VargaLocale){
 const e=v.example;if(!e)return '';
 const at=e.degree+'°'+EXAMPLE_MINUTES+'′ ';
 return lang==='uk'?PLANET[e.planet]+' на '+at+OF[e.sign-1]+' у D'+v.division+' потрапляє до '+OF[e.to-1]+'.':e.planet+' at '+at+SIGN[e.sign-1]+' falls in '+SIGN[e.to-1]+' in D'+v.division+'.';
}
export const SHODASHAVARGA:readonly VargaEntry[]=[
 {
  "division": 1,
  "name": {
   "uk": "Раші",
   "en": "Rashi"
  },
  "theme": {
   "uk": "Життя загалом",
   "en": "Life as a whole"
  },
  "part": {
   "uk": "30°",
   "en": "30°"
  },
  "holds": {
   "uk": "2 години",
   "en": "2 hours"
  },
  "what": {
   "uk": "Це сама натальна карта. Вона показує, у яких знаках і домах стояли планети в мить народження. Решта 15 карт уточнюють те, що вже видно тут, і нічого не скасовують.",
   "en": "This is the birth chart itself. It shows the signs and houses of the planets at the moment of birth. The other 15 charts refine what is already visible here and cancel nothing."
  },
  "how": {
   "uk": "Почніть з трьох речей: Лагна, її управитель і Місяць. Потім знайдіть дім своєї теми: сьомий для стосунків, десятий для роботи.",
   "en": "Start with three things: the Ascendant, its lord and the Moon. Then find the house of your topic: the seventh for relationships, the tenth for work."
  },
  "example": null,
  "exampleText": {
   "uk": "Слово «раші» означає «знак». Якщо в D1 немає підстав для події, дробова карта її не додасть.",
   "en": "Rashi means “sign”. If D1 gives no ground for an event, a divisional chart will not add one."
  }
 },
 {
  "division": 2,
  "name": {
   "uk": "Хора",
   "en": "Hora"
  },
  "theme": {
   "uk": "Гроші та запаси",
   "en": "Money and savings"
  },
  "part": {
   "uk": "15°",
   "en": "15°"
  },
  "holds": {
   "uk": "1 година",
   "en": "1 hour"
  },
  "what": {
   "uk": "Кожен знак ділиться навпіл: одна половина належить Сонцю, друга Місяцю. Тому в D2 лише два знаки, Лев і Рак. Карта показує, як людина заробляє і чи вміє зберегти.",
   "en": "Each sign is split in half: one half belongs to the Sun, the other to the Moon. That is why D2 has only two signs, Leo and Cancer. The chart shows how a person earns and whether they can keep it."
  },
  "how": {
   "uk": "Порахуйте, скільки планет у половині Сонця, а скільки в половині Місяця. Сонячна частина говорить про гроші, здобуті власним зусиллям, місячна про вміння накопичувати й про допомогу людей. Порівняйте з другим та одинадцятим домами D1.",
   "en": "Count the planets in the Sun’s half and in the Moon’s half. The solar part speaks of money won by your own effort, the lunar part of saving and of help from people. Compare with the second and eleventh houses of D1."
  },
  "example": {
   "planet": "Jupiter",
   "sign": 1,
   "degree": 18,
   "to": 4
  },
  "exampleText": {
   "uk": "Юпітер відповідає за достаток. У половині Місяця він радить берегти й примножувати потроху, а не ставити все на один великий виграш.",
   "en": "Jupiter stands for abundance. In the Moon’s half it advises keeping and growing little by little rather than staking everything on one big win."
  }
 },
 {
  "division": 3,
  "name": {
   "uk": "Дреккана",
   "en": "Drekkana"
  },
  "theme": {
   "uk": "Сміливість, брати й сестри",
   "en": "Courage, brothers and sisters"
  },
  "part": {
   "uk": "10°",
   "en": "10°"
  },
  "holds": {
   "uk": "40 хв",
   "en": "40 min"
  },
  "what": {
   "uk": "Знак ділиться на три частини по 10°. За традицією D3 говорить про братів і сестер, а ще про те, чи вистачає людині духу почати справу й довести її до кінця.",
   "en": "The sign is split into three parts of 10°. By tradition D3 speaks of brothers and sisters, and of whether a person has the nerve to start something and finish it."
  },
  "how": {
   "uk": "Знайдіть управителя третього дому D1 і подивіться, де він у D3. Другим перевірте Марс: він природний показник сміливості.",
   "en": "Find the lord of the third house of D1 and see where it stands in D3. Then check Mars, the natural significator of courage."
  },
  "example": {
   "planet": "Mars",
   "sign": 5,
   "degree": 22,
   "to": 1
  },
  "exampleText": {
   "uk": "У D3 Марс у власному знаку. Хоробрість тут не показна: у потрібну мить людина робить крок, хоч доти могла вагатися.",
   "en": "In D3 Mars is in its own sign. The courage here is not for show: at the right moment the person takes the step, even after hesitating."
  }
 },
 {
  "division": 4,
  "name": {
   "uk": "Чатуртхамша",
   "en": "Chaturthamsa"
  },
  "theme": {
   "uk": "Дім і нерухомість",
   "en": "Home and property"
  },
  "part": {
   "uk": "7°30′",
   "en": "7°30′"
  },
  "holds": {
   "uk": "30 хв",
   "en": "30 min"
  },
  "what": {
   "uk": "Чотири частини знака, чотири стіни дому. До D4 звертаються, коли питають про житло, землю, переїзд і про те, чи буде людині де спертися.",
   "en": "Four parts of a sign, four walls of a house. D4 is opened for questions about housing, land, moving and whether a person will have firm ground."
  },
  "how": {
   "uk": "Подивіться на четвертий дім D1, його управителя й на те, як той почувається в D4. Марс додає до теми землю й будівництво, Венера затишок.",
   "en": "Look at the fourth house of D1, its lord and how that planet feels in D4. Mars adds land and building to the topic, Venus adds comfort."
  },
  "example": {
   "planet": "Venus",
   "sign": 6,
   "degree": 18,
   "to": 12
  },
  "exampleText": {
   "uk": "У D1 Венера в падінні, а в D4 в екзальтації. Затишок такій людині дістається не одразу, зате у власному домі вона вміє його створити.",
   "en": "In D1 Venus is debilitated, in D4 it is exalted. Comfort does not come to such a person at once, but in their own home they know how to create it."
  }
 },
 {
  "division": 7,
  "name": {
   "uk": "Саптамша",
   "en": "Saptamsa"
  },
  "theme": {
   "uk": "Діти й те, що ви створюєте",
   "en": "Children and what you create"
  },
  "part": {
   "uk": "4°17′",
   "en": "4°17′"
  },
  "holds": {
   "uk": "17 хв",
   "en": "17 min"
  },
  "what": {
   "uk": "Сьома частина знака. Традиція читає за нею стосунки з дітьми, виховання та справи, які житимуть довше за свого автора. Робити з неї висновки про здоров’я чи народження дитини не варто.",
   "en": "One seventh of a sign. Tradition reads here the relationship with children, their upbringing and work that outlives its author. It is no basis for conclusions about health or having a child."
  },
  "how": {
   "uk": "Почніть із п’ятого дому D1 та його управителя, потім знайдіть у D7 Юпітер. Чим він сильніший, тим легше людині вчити й підтримувати інших.",
   "en": "Start with the fifth house of D1 and its lord, then find Jupiter in D7. The stronger it is, the easier it is for the person to teach and support others."
  },
  "example": {
   "planet": "Jupiter",
   "sign": 10,
   "degree": 2,
   "to": 4
  },
  "exampleText": {
   "uk": "З падіння в D1 Юпітер переходить до екзальтації в D7. У загальних справах людині бракує віри в себе, а поруч із дитиною чи учнем ця віра з’являється.",
   "en": "From debilitation in D1 Jupiter moves to exaltation in D7. In general matters the person lacks faith in themselves, but beside a child or a student that faith appears."
  }
 },
 {
  "division": 9,
  "name": {
   "uk": "Навамша",
   "en": "Navamsa"
  },
  "theme": {
   "uk": "Шлюб і справжня сила планет",
   "en": "Marriage and the real strength of planets"
  },
  "part": {
   "uk": "3°20′",
   "en": "3°20′"
  },
  "holds": {
   "uk": "13 хв",
   "en": "13 min"
  },
  "what": {
   "uk": "Найважливіша карта після D1. Знак ділиться на дев’ять частин, і кожна дорівнює одній чверті накшатри. За D9 читають шлюб, цінності й те, якою людина стає з роками. Нею ж перевіряють, чи справді сильна планета, яка гарно виглядає в D1.",
   "en": "The most important chart after D1. A sign is split into nine parts, each equal to one quarter of a nakshatra. D9 is read for marriage, values and who a person becomes with the years. It also tests whether a planet that looks good in D1 is truly strong."
  },
  "how": {
   "uk": "Знайдіть управителя сьомого дому D1 і Венеру, подивіться на їхні знаки в D9. Далі порівняйте Лагну обох карт. Якщо планета в D1 і D9 стоїть в одному знаку, її називають варготтамою і вважають стійкою.",
   "en": "Find the lord of the seventh house of D1 and Venus, and look at their signs in D9. Then compare the Ascendant of both charts. A planet in the same sign in D1 and D9 is called vargottama and is considered steady."
  },
  "example": {
   "planet": "Venus",
   "sign": 6,
   "degree": 14,
   "to": 2
  },
  "exampleText": {
   "uk": "У D1 Венера в падінні, у D9 у власному знаку. Замолоду така людина може вимагати від кохання забагато. З роками вона вчиться цінувати просте, і стосунки міцнішають.",
   "en": "In D1 Venus is debilitated, in D9 it is in its own sign. In youth such a person may demand too much of love. With the years they learn to value simple things, and relationships grow stronger."
  }
 },
 {
  "division": 10,
  "name": {
   "uk": "Дашамша",
   "en": "Dashamsa"
  },
  "theme": {
   "uk": "Робота й покликання",
   "en": "Work and calling"
  },
  "part": {
   "uk": "3°",
   "en": "3°"
  },
  "holds": {
   "uk": "12 хв",
   "en": "12 min"
  },
  "what": {
   "uk": "Десята частина знака розповідає про справу: у якій ролі людину помічають, що їй довіряють і як росте її ім’я.",
   "en": "One tenth of a sign tells about work: in which role a person is noticed, what they are trusted with and how their name grows."
  },
  "how": {
   "uk": "Візьміть управителя десятого дому D1 і знайдіть його в D10. Потім подивіться на Сонце, показник влади, і Сатурн, показник праці. Планета в десятому домі D10 часто описує сам характер роботи.",
   "en": "Take the lord of the tenth house of D1 and find it in D10. Then look at the Sun, which stands for authority, and Saturn, which stands for labour. A planet in the tenth house of D10 often describes the nature of the work."
  },
  "example": {
   "planet": "Saturn",
   "sign": 3,
   "degree": 14,
   "to": 7
  },
  "exampleText": {
   "uk": "У D10 Сатурн в екзальтації. Кар’єра росте повільно й тримається на справедливості: такій людині доручають те, що не можна зірвати.",
   "en": "In D10 Saturn is exalted. The career grows slowly and rests on fairness: such a person is given work that must not fail."
  }
 },
 {
  "division": 12,
  "name": {
   "uk": "Двадашамша",
   "en": "Dwadasamsa"
  },
  "theme": {
   "uk": "Батьки та рід",
   "en": "Parents and ancestry"
  },
  "part": {
   "uk": "2°30′",
   "en": "2°30′"
  },
  "holds": {
   "uk": "10 хв",
   "en": "10 min"
  },
  "what": {
   "uk": "Дванадцять частин знака, повне коло зодіаку в кожному з них. За D12 читають стосунки з батьками й те, що перейшло від роду: звички, правила, очікування.",
   "en": "Twelve parts of a sign, a full circle of the zodiac inside each one. D12 is read for the relationship with parents and for what came from the family: habits, rules, expectations."
  },
  "how": {
   "uk": "Про матір говорять четвертий дім і Місяць, про батька дев’ятий дім і Сонце. Знайдіть їх у D12 і порівняйте з D1.",
   "en": "The fourth house and the Moon speak of the mother, the ninth house and the Sun of the father. Find them in D12 and compare with D1."
  },
  "example": {
   "planet": "Moon",
   "sign": 2,
   "degree": 6,
   "to": 4
  },
  "exampleText": {
   "uk": "Місяць сильний в обох картах. Від матері або бабусі людина взяла вміння заспокоїти, нагодувати й вислухати.",
   "en": "The Moon is strong in both charts. From a mother or grandmother the person took the ability to calm, feed and listen."
  }
 },
 {
  "division": 16,
  "name": {
   "uk": "Шодашамша",
   "en": "Shodasamsa"
  },
  "theme": {
   "uk": "Комфорт і транспорт",
   "en": "Comfort and vehicles"
  },
  "part": {
   "uk": "1°52′",
   "en": "1°52′"
  },
  "holds": {
   "uk": "7–8 хв",
   "en": "7–8 min"
  },
  "what": {
   "uk": "Традиція пов’язує D16 з машинами й подорожами, а ширше з тим, чи вміє людина насолоджуватися тим, що має.",
   "en": "Tradition links D16 to vehicles and travel, and more broadly to whether a person can enjoy what they have."
  },
  "how": {
   "uk": "Дивіться на четвертий дім D1 і Венеру. Якщо Венера в D16 слабка, речей може бути багато, а радості від них мало.",
   "en": "Look at the fourth house of D1 and at Venus. If Venus is weak in D16, there may be many things and little joy from them."
  },
  "example": {
   "planet": "Venus",
   "sign": 2,
   "degree": 2,
   "to": 6
  },
  "exampleText": {
   "uk": "У D1 Венера у власному знаку, у D16 в падінні. Гроші на зручності знайдуться, але людина весь час помічає, що можна було купити кращу модель.",
   "en": "In D1 Venus is in its own sign, in D16 it is debilitated. There will be money for comfort, but the person keeps noticing that a better model was available."
  }
 },
 {
  "division": 20,
  "name": {
   "uk": "Вімшамша",
   "en": "Vimsamsa"
  },
  "theme": {
   "uk": "Духовна практика",
   "en": "Spiritual practice"
  },
  "part": {
   "uk": "1°30′",
   "en": "1°30′"
  },
  "holds": {
   "uk": "6 хв",
   "en": "6 min"
  },
  "what": {
   "uk": "D20 показує, що людині допомагає в практиці: молитва, вивчення текстів, служіння чи тиша. Відкривають її тоді, коли сама практика вже є.",
   "en": "D20 shows what helps a person in practice: prayer, study of texts, service or silence. It is opened when the practice itself already exists."
  },
  "how": {
   "uk": "Порівняйте дев’ятий дім D1 з D20, а потім знайдіть Юпітер і Кету. Юпітер говорить про вчителя й віру, Кету про вміння відпускати.",
   "en": "Compare the ninth house of D1 with D20, then find Jupiter and Ketu. Jupiter speaks of the teacher and faith, Ketu of the ability to let go."
  },
  "example": {
   "planet": "Jupiter",
   "sign": 9,
   "degree": 26,
   "to": 10
  },
  "exampleText": {
   "uk": "Юпітер сильний у D1 і в падінні в D20. Людина знає про духовне багато, а щоденна практика дається важко. Допоможе короткий сталий розклад.",
   "en": "Jupiter is strong in D1 and debilitated in D20. The person knows much about the spiritual, but daily practice is hard. A short fixed schedule will help."
  }
 },
 {
  "division": 24,
  "name": {
   "uk": "Чатурвімшамша",
   "en": "Chaturvimshamsa"
  },
  "theme": {
   "uk": "Навчання і знання",
   "en": "Learning and knowledge"
  },
  "part": {
   "uk": "1°15′",
   "en": "1°15′"
  },
  "holds": {
   "uk": "5 хв",
   "en": "5 min"
  },
  "what": {
   "uk": "Другу назву, Сіддхамша, перекладають як «частина досягнення». За D24 читають, як людина вчиться і що з вивченого лишається з нею.",
   "en": "Its second name, Siddhamsa, is translated as “the part of accomplishment”. D24 is read for how a person learns and what stays with them afterwards."
  },
  "how": {
   "uk": "Перевірте четвертий і п’ятий доми D1, потім Меркурій та Юпітер у D24. Меркурій відповідає за вправність, Юпітер за розуміння.",
   "en": "Check the fourth and fifth houses of D1, then Mercury and Jupiter in D24. Mercury stands for skill, Jupiter for understanding."
  },
  "example": {
   "planet": "Mercury",
   "sign": 6,
   "degree": 14,
   "to": 3
  },
  "exampleText": {
   "uk": "Меркурій в екзальтації в D1 і у власному знаку в D24. Людина швидко схоплює нове й добре пояснює іншим, особливо письмово.",
   "en": "Mercury is exalted in D1 and in its own sign in D24. The person quickly grasps new things and explains them well, especially in writing."
  }
 },
 {
  "division": 27,
  "name": {
   "uk": "Бхамша",
   "en": "Bhamsha"
  },
  "theme": {
   "uk": "Сила й витривалість",
   "en": "Strength and stamina"
  },
  "part": {
   "uk": "1°07′",
   "en": "1°07′"
  },
  "holds": {
   "uk": "4–5 хв",
   "en": "4–5 min"
  },
  "what": {
   "uk": "Знак ділиться на 27 частин, стільки ж, скільки є накшатр. Карта показує, на що людина спирається під навантаженням і де швидко втомлюється.",
   "en": "A sign is split into 27 parts, as many as there are nakshatras. The chart shows what a person leans on under load and where they tire quickly."
  },
  "how": {
   "uk": "Дивіться на управителя Лагни D1, Сонце й Марс у D27. Сильні планети тут працюють як запас міцності.",
   "en": "Look at the lord of the D1 Ascendant, the Sun and Mars in D27. Strong planets here work as a reserve."
  },
  "example": {
   "planet": "Sun",
   "sign": 10,
   "degree": 2,
   "to": 5
  },
  "exampleText": {
   "uk": "У D27 Сонце у власному знаку. Зовні людина стримана, але що складніша ситуація, то певніше вона тримається.",
   "en": "In D27 the Sun is in its own sign. Outwardly the person is reserved, but the harder the situation, the more surely they hold."
  }
 },
 {
  "division": 30,
  "name": {
   "uk": "Трімшамша",
   "en": "Trimsamsa"
  },
  "theme": {
   "uk": "Труднощі й слабкі місця",
   "en": "Difficulties and weak spots"
  },
  "part": {
   "uk": "5 нерівних частин",
   "en": "5 unequal parts"
  },
  "holds": {
   "uk": "20–32 хв",
   "en": "20–32 min"
  },
  "what": {
   "uk": "Тут знак ділиться на п’ять нерівних частин, якими керують Марс, Сатурн, Юпітер, Меркурій і Венера. За D30 шукають, де людина сама собі шкодить і чим це виправити. Лякатися цієї карти не треба.",
   "en": "Here a sign is split into five unequal parts ruled by Mars, Saturn, Jupiter, Mercury and Venus. D30 is read for where a person harms themselves and how to correct it. There is no need to fear this chart."
  },
  "how": {
   "uk": "Візьміть шостий і восьмий доми D1 та подивіться на їхніх управителів у D30. Сильна планета показує, що з труднощами є чим упоратися.",
   "en": "Take the sixth and eighth houses of D1 and look at their lords in D30. A strong planet shows there is something to handle the difficulty with."
  },
  "example": {
   "planet": "Mars",
   "sign": 4,
   "degree": 22,
   "to": 10
  },
  "exampleText": {
   "uk": "У D1 Марс у падінні, у D30 в екзальтації. Гнів довго сидить усередині, але в справжній скруті людина діє холоднокровно.",
   "en": "In D1 Mars is debilitated, in D30 it is exalted. Anger sits inside for a long time, but in real trouble the person acts with a cool head."
  }
 },
 {
  "division": 40,
  "name": {
   "uk": "Кхаведамша",
   "en": "Khavedamsa"
  },
  "theme": {
   "uk": "Материнський рід",
   "en": "The mother’s family line"
  },
  "part": {
   "uk": "0°45′",
   "en": "0°45′"
  },
  "holds": {
   "uk": "3 хв",
   "en": "3 min"
  },
  "what": {
   "uk": "D40 показує добре й складне, що прийшло по лінії матері. Школи тлумачать її по-різному, тож це додатковий штрих, а не основа читання.",
   "en": "D40 shows the good and the difficult that came through the mother’s line. Schools read it differently, so it is an extra touch rather than the base of a reading."
  },
  "how": {
   "uk": "Знайдіть у D40 Місяць і управителя четвертого дому D1. Порівняйте з D12: якщо обидві карти кажуть одне, на це можна спертися.",
   "en": "Find the Moon and the lord of the fourth house of D1 in D40. Compare with D12: if both charts say the same, you can rely on it."
  },
  "example": {
   "planet": "Moon",
   "sign": 4,
   "degree": 10,
   "to": 8
  },
  "exampleText": {
   "uk": "Місяць сильний у D1 і в падінні в D40. Людина турботлива, але тривожиться так, як тривожилися жінки в її роду. Помітити це вже півсправи.",
   "en": "The Moon is strong in D1 and debilitated in D40. The person is caring but worries the way the women of the family worried. Noticing it is half the work."
  }
 },
 {
  "division": 45,
  "name": {
   "uk": "Акшаведамша",
   "en": "Akshavedamsa"
  },
  "theme": {
   "uk": "Батьківський рід",
   "en": "The father’s family line"
  },
  "part": {
   "uk": "0°40′",
   "en": "0°40′"
  },
  "holds": {
   "uk": "2–3 хв",
   "en": "2–3 min"
  },
  "what": {
   "uk": "Пара до D40: тут читають те, що прийшло по лінії батька, насамперед честь, правила й ставлення до обов’язку.",
   "en": "The pair to D40: here one reads what came through the father’s line, above all honour, rules and the attitude to duty."
  },
  "how": {
   "uk": "Дивіться на Сонце та управителя дев’ятого дому D1 у D45. Для цієї карти час народження потрібен з точністю до двох-трьох хвилин.",
   "en": "Look at the Sun and the lord of the ninth house of D1 in D45. This chart needs a birth time accurate to two or three minutes."
  },
  "example": {
   "planet": "Sun",
   "sign": 3,
   "degree": 7,
   "to": 7
  },
  "exampleText": {
   "uk": "У D45 Сонце в падінні. Батькове слово важило для людини багато, і чужої похвали їй довго бракує. Легшає, коли вона починає хвалити себе сама.",
   "en": "In D45 the Sun is debilitated. The father’s word weighed a great deal, and for a long time the person lacks praise from others. It gets easier when they start giving it to themselves."
  }
 },
 {
  "division": 60,
  "name": {
   "uk": "Шаштіамша",
   "en": "Shashtiamsa"
  },
  "theme": {
   "uk": "Корені всієї карти",
   "en": "The roots of the whole chart"
  },
  "part": {
   "uk": "0°30′",
   "en": "0°30′"
  },
  "holds": {
   "uk": "2 хв",
   "en": "2 min"
  },
  "what": {
   "uk": "Найтонша з 16 карт. Парашара радить дивитися за нею все, а в оцінці сили планет, Вімшопаці, вона важить найбільше: 4 бали з 20. За D60 читають, що дісталося людині від початку.",
   "en": "The finest of the 16 charts. Parashara advises looking at everything through it, and in Vimshopaka, the score of planetary strength, it weighs the most: 4 points of 20. D60 is read for what a person was given from the start."
  },
  "how": {
   "uk": "Знайдіть управителя Лагни D1 у D60, потім подивіться, у якій із 60 часток стоїть кожна планета: частки мають імена і бувають сприятливі та суворі. Лагна D60 змінюється приблизно що дві хвилини, а планети стоять у ній значно довше.",
   "en": "Find the lord of the D1 Ascendant in D60, then see which of the 60 parts each planet occupies: the parts have names and are either kind or harsh. The D60 Ascendant changes about every two minutes, while the planets hold for much longer."
  },
  "example": {
   "planet": "Saturn",
   "sign": 7,
   "degree": 14,
   "to": 11
  },
  "exampleText": {
   "uk": "Сатурн сильний в обох картах. Терпіння такій людині дане від початку, і довгі справи вона доводить до кінця.",
   "en": "Saturn is strong in both charts. Patience was given to such a person from the start, and they finish long work."
  }
 }
];
