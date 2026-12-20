import {PEDIA_SEO_PANCHANGA} from './pedia-seo-panchanga.ts';
import {PEDIA_SEO_JYOTISH} from './pedia-seo-jyotish.ts';
import {PEDIA_SEO_COSMOS} from './pedia-seo-cosmos.ts';
/** Hand-edited, bilingual reference guides. No scraped, synthetic or bulk SEO pages. */
export type PediaLocale='en'|'uk';
export type PediaText={en:string;uk:string};
export type PediaCategory='jyotish'|'western'|'panchanga'|'tarot'|'astronomy'|'practice';
export type PediaArticle={
 slug:string;category:PediaCategory;minutes:number;title:PediaText;summary:PediaText;
 sections:{title:PediaText;paragraphs:PediaText[];toolAction?:PediaText}[];
 related:string[];tool:'panchanga'|'astrology/jyotish'|'horoscope'|'tarot'|'yoga'|'eclipses/2027';
 references:{label:string;url:string}[];
};
export const PEDIA_CATEGORIES:{id:PediaCategory;title:PediaText;description:PediaText}[]=[
 {id:'jyotish',title:{en:'Vedic Astrology & Jyotish',uk:'Ведична астрологія та Джйотіш'},description:{en:'Birth charts, houses, nakshatras and planetary periods',uk:'Натальні карти, доми, накшатри й планетарні періоди'}},
 {id:'western',title:{en:'Western Astrology',uk:'Західна астрологія'},description:{en:'Zodiac frameworks, planetary symbols and interpretation',uk:'Системи зодіаку, планетна символіка й трактування'}},
 {id:'panchanga',title:{en:'Panchanga & Vedic Calendar',uk:'Панчанга й ведичний календар'},description:{en:'Five calendar limbs and location-dependent daily timing',uk:'П’ять складників календаря й локальний час доби'}},
 {id:'tarot',title:{en:'Tarot & Symbolism',uk:'Таро та символізм'},description:{en:'Cards, questions, spreads and reflective interpretation',uk:'Карти, запитання, розклади й символічні тлумачення'}},
 {id:'astronomy',title:{en:'Astronomy & the Moon',uk:'Астрономія та Місяць'},description:{en:'Observational cycles and how the sky is calculated',uk:'Небесні цикли, спостереження й обчислення'}},
 {id:'practice',title:{en:'Mindfulness & Practice',uk:'Усвідомленість і практики'},description:{en:'Yoga, breath and practical reflection',uk:'Йога, дихання та щоденна рефлексія'}}
];
export const PEDIA_ARTICLES:PediaArticle[]=[
 ...PEDIA_SEO_PANCHANGA,
 ...PEDIA_SEO_JYOTISH,
 ...PEDIA_SEO_COSMOS,
 {
  "slug": "zodiac-signs-vs-constellations",
  "category": "astronomy",
  "minutes": 7,
  "title": {
    "en": "Zodiac Signs vs. Constellations: Understanding the Difference",
    "uk": "Знаки зодіаку та сузір'я: чому це не одне й те саме"
  },
  "summary": {
    "en": "Discover why the Sun crosses thirteen astronomical constellations but tropical and sidereal astrology each use twelve signs, and how precession explains their differences.",
    "uk": "Дізнайся, чому Сонце проходить через тринадцять астрономічних сузір’їв, а тропічний і сидеричний зодіаки мають по дванадцять знаків, та яку роль відіграє прецесія."
  },
  "sections": [
    {
      "title": {
        "en": "A sky map is not a zodiac ruler",
        "uk": "Карта неба — не шкала зодіаку"
      },
      "paragraphs": [
        {
          "en": "Imagine marking the Sun’s direction on a celestial globe every day for a year. The resulting path is the ecliptic. A modern constellation is a bounded region on that globe, not merely a drawing connecting bright stars. The International Astronomical Union recognizes 88 such regions. Their intersections with the ecliptic have unequal lengths: the Sun’s apparent centre crosses thirteen of them, including Ophiuchus.",
          "uk": "Уяви, що щодня протягом року позначаєш напрямок на Сонце на небесному глобусі. Отримана лінія — екліптика. Сучасне сузір’я є ділянкою небесної сфери з визначеними межами, а не лише малюнком із яскравих зір. Міжнародний астрономічний союз визнає 88 таких ділянок. Їхні перетини з екліптикою мають різну довжину: видимий центр Сонця проходить через тринадцять із них, зокрема Змієносця."
        },
        {
          "en": "A zodiac sign instead acts like a graduation on a circular ruler. Twelve equal divisions of 30° cover the full 360°. Surviving Babylonian astronomical texts attest this mathematical framework in the fifth century BCE; the precise date of its invention remains uncertain. Familiar constellation names became labels for sectors, but a sector is not a modern constellation boundary. This distinction also explains why the Sun spends different lengths of time in different astronomical constellations.",
          "uk": "Знак зодіаку натомість нагадує поділку кругової шкали. Дванадцять рівних секторів по 30° охоплюють усі 360°. Вавилонські астрономічні тексти засвідчують таку математичну систему у V столітті до н. е.; точний час її виникнення невідомий. Знайомі назви сузір’їв стали назвами секторів, але сектор не є сучасною межею сузір’я. Саме тому Сонце перебуває в різних астрономічних сузір’ях неоднаковий час."
        }
      ]
    },
    {
      "title": {
        "en": "Two rulers, one direction: precession and ayanamsa",
        "uk": "Дві шкали, один напрямок: прецесія та аянамша"
      },
      "paragraphs": [
        {
          "en": "The tropical ruler begins at the March equinox, where the Sun crosses the celestial equator northward. The sidereal ruler also has twelve equal signs but uses a conventional stellar reference. Earth’s rotational axis gradually changes orientation under gravitational torques, principally from the Moon and Sun. Over a roughly 26,000-year precession cycle, the equinox shifts relative to the stars; the present general rate is about 50 arcseconds per year. Ayanamsa expresses the angular difference between tropical and a chosen sidereal origin.",
          "uk": "Тропічна шкала починається в точці березневого рівнодення, де Сонце перетинає небесний екватор у північному напрямку. Сидерична шкала також має дванадцять рівних знаків, але спирається на умовний зоряний орієнтир. Вісь обертання Землі поступово змінює напрямок під дією гравітаційних моментів, переважно від Місяця й Сонця. За приблизно 26 тисяч років циклу прецесії точка рівнодення зміщується відносно зір; сучасна загальна швидкість становить близько 50 кутових секунд на рік. Аянамша виражає кутову різницю між тропічним і обраним сидеричним початком відліку."
        },
        {
          "en": "Try an illustrative calculation: take a tropical longitude of 40° and assume an ayanamsa of 24°. The sidereal longitude is then 16° (40 − 24), giving tropical Taurus and sidereal Aries. The assumed offset is rounded for teaching, not an ephemeris result for a particular date. Neither label alone identifies the official constellation: that requires the actual celestial direction and the IAU boundaries. Different sidereal conventions can also yield different labels near a sector boundary.",
          "uk": "Розглянь умовний розрахунок: тропічна довгота дорівнює 40°, а аянамша — 24°. Сидерична довгота становить 16° (40 − 24), тобто тропічний знак — Телець, а сидеричний — Овен. Зміщення округлено для навчального прикладу, це не ефемеридний розрахунок на конкретну дату. Жодна назва сама по собі не визначає офіційного сузір’я: потрібні фактичний небесний напрямок і межі IAU. Різні сидеричні конвенції також можуть давати різні назви поблизу межі сектора."
        }
      ],
      "toolAction": {
        "en": "Explore sidereal placements in your birth chart",
        "uk": "Переглянути сидеричні положення в натальній карті"
      }
    },
    {
      "title": {
        "en": "Ophiuchus and what a chart can actually tell you",
        "uk": "Змієносець і що насправді показує карта"
      },
      "paragraphs": [
        {
          "en": "Ophiuchus is a genuine astronomical constellation, not a newly discovered thirteenth sign. Its intersection with the ecliptic does not change the definition of either twelve-sector zodiac. To compare a chart with the sky, record the date, time, coordinate convention and ayanamsa, then consult a star atlas for the constellation. Do not use a list of constellation crossing dates as a substitute for a tropical or sidereal calculation. Accurate celestial coordinates do not establish that astrological personality or prediction claims are scientifically valid.",
          "uk": "Змієносець — справжнє астрономічне сузір’я, а не щойно відкритий тринадцятий знак. Його перетин з екліптикою не змінює визначення жодного з дванадцятисекторних зодіаків. Щоб зіставити карту з небом, запиши дату, час, систему координат і аянамшу, а потім звернися до зоряного атласу для визначення сузір’я. Не підміняй тропічний чи сидеричний розрахунок списком дат проходження сузір’їв. Точність небесних координат не доводить наукової достовірності астрологічних тверджень про особистість або прогнози."
        },
        {
          "en": "Educational partnership — Galaxiora × ORACLASTRA. This independent guide complements Fabrice Malaizé’s educational article at ORACLASTRA. His visual comparison of constellation crossing durations and zodiac sectors offers another way to explore the distinction; follow the attributed partner resource below to see the original infographic. Astronomy and symbolic traditions are best discussed with their different definitions and evidence standards made explicit.",
          "uk": "Освітня співпраця — Galaxiora × ORACLASTRA. Цей самостійний матеріал доповнює освітню статтю Fabrice Malaizé на ORACLASTRA. Його візуальне зіставлення тривалості проходження сузір’їв і секторів зодіаку пропонує інший спосіб зрозуміти відмінність; оригінальну інфографіку можна переглянути за авторським посиланням нижче. Обговорюючи астрономію та символічні традиції, важливо чітко розрізняти їхні визначення й стандарти доказовості."
        }
      ]
    }
  ],
  "related": [
    "sidereal-and-tropical",
    "moon-phases-and-lunar-calendar"
  ],
  "tool": "astrology/jyotish",
  "references": [
    {
      "label": "International Astronomical Union · The Constellations",
      "url": "https://www.iau.org/public/themes/constellations/"
    },
    {
      "label": "Astronomical Society of the Pacific / NASA Night Sky Network · Constellations of the Zodiac",
      "url": "https://nightsky.jpl.nasa.gov/media/documents/resources/SolSysStarMaps2.pdf#page=4"
    },
    {
      "label": "A study of Babylonian planetary theory I · The 360° zodiac",
      "url": "https://doi.org/10.1007/s00407-018-0216-0"
    },
    {
      "label": "Fabrice Malaizé · ORACLASTRA · Zodiac Signs vs. Constellations (partner infographic)",
      "url": "https://oraclastra.com/blog/en/zodiac-signs-vs-constellations.html#zodiac-infographic"
    }
  ]
},
 {slug:'panchanga-five-limbs-explained',category:'panchanga',minutes:9,
  title:{en:'The Five Parts of Panchanga: Tithi, Vara, Nakshatra, Nitya Yoga and Karana',uk:'П’ять складників Панчанги: тітхі, вара, накшатра, нітья-йога й карана'},
  summary:{en:'Learn what each Panchanga element measures, why transitions differ from midnight, and how to use a calendar for your own city.',uk:'Що вимірює кожен складник Панчанги, чому переходи не збігаються з північчю та як читати календар для свого міста.'},
  sections:[
   {title:{en:'Panchanga is more than a date',uk:'Панчанга — більше ніж дата'},paragraphs:[
    {en:'Panchanga literally refers to five limbs of the traditional Indian almanac. These are Vara (weekday), Tithi (lunar elongation), Nakshatra (Moon’s sidereal sector), Nitya Yoga (one of 27 periods determined by the sum of the sidereal longitudes of the Sun and Moon) and Karana (half a tithi). They form different views of the same day; none is a substitute for the others.',uk:'Панчанга — традиційний індійський календар із п’яти складників: вара (день тижня), тітхі (кутова відстань Місяця від Сонця), накшатра (сидеричний сектор Місяця), нітья-йога (один із 27 періодів, визначених за сумою сидеричних довгот Сонця й Місяця) і карана (половина тітхі). Кожен описує інший аспект дня й не замінює решту.'},
    {en:'A Panchanga display may also show sunrise, sunset, lunar phases, Rahu Kalam and Muhurta intervals. Those are useful additional computations, not extra members of the classical five. Local sunrise and the chosen traditional convention matter when a date is assigned to a festival or an observance.',uk:'Календар також може показувати схід і захід Сонця, фази Місяця, Раху-калам і часові інтервали мухурти. Це додаткові розрахунки, а не нові складники класичної п’ятірки. Для дат свят і традиційних практик важливі місцевий схід Сонця та прийнята календарна школа.'}
   ]},
   {title:{en:'What is actually calculated?',uk:'Що саме обчислюється?'},paragraphs:[
    {en:'Tithi advances whenever the Moon–Sun longitude difference increases by another 12°. Each Karana covers 6°. A Nakshatra occupies 13°20′ of sidereal longitude, making 27 sectors around the full 360° circle. Nitya Yoga changes after each 13°20′ increment of the combined sidereal Sun and Moon longitudes. Vara follows the weekday rule used by the selected calendar tradition.',uk:'Тітхі змінюється щоразу, коли різниця довгот Місяця й Сонця перетинає чергові 12°. Карана охоплює 6°. Накшатра займає 13°20′ сидеричної довготи — разом 27 секторів на колі 360°. Нітья-йога змінюється після кожних 13°20′ суми сидеричних довгот Сонця й Місяця. Вара визначається правилом дня тижня обраної календарної традиції.'},
    {en:'Because the Moon does not move at a fixed speed relative to the Sun, a tithi is not a fixed 24-hour civil day. A transition can happen in the afternoon or at night. An accurate interface should show the exact transition time and its local time zone instead of assigning every factor one label for the whole day.',uk:'Місяць рухається відносно Сонця з нерівномірною швидкістю, тому тітхі не дорівнює стандартній цивільній добі на 24 години. Перехід може настати вдень або вночі. Точний календар показує момент переходу з урахуванням часового поясу, а не видає одне значення на всю добу.'}
   ]},
   {title:{en:'A practical three-step reading',uk:'Практичний порядок читання'},paragraphs:[
    {en:'First select the city and date. Second inspect the active Tithi and Nakshatra together with their upcoming transitions. Third compare any suggested time window with the other relevant checks: weekday, sunrise-based intervals and the specific purpose of your activity. A favorable label for one factor does not certify every possible occasion.',uk:'Спочатку обери місто й дату. Далі подивися поточні тітхі та накшатру й моменти їх переходів. Потім зістав запропонований часовий інтервал з іншими потрібними перевірками: днем тижня, інтервалами від сходу Сонця та конкретною метою справи. Сприятливість одного показника ще не означає повної сертифікації будь-якої події.'},
    {en:'Example: a tithi could switch at 15:40 local time while the nakshatra continues into the evening. If your activity depends on both, reading only the values shown at sunrise may miss the change. Use Galaxiora Panchanga to inspect actual city-based windows; do not transfer intervals from another city without recalculation.',uk:'Наприклад, тітхі може змінитися о 15:40 місцевого часу, а накшатра триватиме до вечора. Якщо для дії важливі обидва показники, значень лише на сході Сонця недостатньо. Перевір точні інтервали у Панчанзі Galaxiora для свого міста: час іншого міста не можна просто переносити без перерахунку.'}
   ]}
  ],related:['nakshatras','sidereal-and-tropical'],tool:'panchanga',
  references:[{label:'India Meteorological Department · Rashtriya Panchanga, calculations explained',url:'https://packolkata.imd.gov.in/panchang/en/explanation'}]
 },
 {slug:'moon-phases-and-lunar-calendar',category:'astronomy',minutes:8,
  title:{en:'Moon Phases, Lunar Months and What You Can Observe',uk:'Фази Місяця, місячний календар і що можна спостерігати'},
  summary:{en:'Why the Moon changes its appearance, why a lunar month is about 29.5 days, and how phases relate to tithi without being identical.',uk:'Чому вигляд Місяця змінюється, звідки беруться приблизно 29,5 доби місячного циклу та як фази співвідносяться з тітхі.'},
  sections:[
   {title:{en:'The geometry of a phase',uk:'Геометрія місячної фази'},paragraphs:[
    {en:'The Moon reflects sunlight; it does not produce visible light of its own. About half of the lunar sphere is illuminated at most times. As the Moon orbits Earth, our viewing angle changes, revealing different portions of that sunlit half. That is why we see crescents, quarters and the full Moon.',uk:'Місяць відбиває сонячне світло й не випромінює власного видимого світла. Майже завжди Сонце освітлює половину місячної кулі. Коли Місяць обертається навколо Землі, змінюється наш кут огляду освітленої частини — так виникають серпи, чверті й повня.'},
    {en:'A phase is not caused by Earth’s shadow, except during an actual lunar eclipse. In a new Moon, the sunlit side faces mostly away from us; near full Moon, most of the sunlit side is visible. Eclipses require an additional alignment because the Moon’s orbital plane is tilted relative to Earth’s path around the Sun.',uk:'Звичайні фази не виникають від земної тіні: вона бере участь лише в справжньому місячному затемненні. Під час молодика освітлений бік майже відвернутий від нас, а поблизу повні — переважно видимий. Затемнення потребує додаткового вирівнювання, адже площина місячної орбіти нахилена до площини земної орбіти.'}
   ]},
   {title:{en:'Two lunar clocks',uk:'Два способи рахувати місячний рух'},paragraphs:[
    {en:'The Moon returns to approximately the same direction among the stars in about 27.3 days, a sidereal month. But the Earth–Moon system is also moving around the Sun, so the interval from one new Moon to the next is longer: on average about 29.5 days. That is the synodic month underlying the familiar cycle of phases.',uk:'Місяць повертається приблизно до того самого напрямку серед зір за 27,3 доби — це сидеричний місяць. Проте система Земля–Місяць одночасно рухається навколо Сонця, тому від одного молодика до наступного минає в середньому близько 29,5 доби. Це синодичний місяць, який визначає знайомий цикл фаз.'},
    {en:'The traditional tithi divides the changing Moon–Sun longitude separation into thirty steps of 12° each. It is related to the phase cycle, but each tithi has its own start and end moment, whereas an observational label such as waxing crescent describes a broader visual appearance. Do not treat “tithi number” and “phase name” as interchangeable.',uk:'Традиційний тітхі поділяє зміну різниці довгот Місяця й Сонця на тридцять кроків по 12°. Він пов’язаний із фазовим циклом, але кожен тітхі має власні моменти початку й кінця. Назва на кшталт «зростаючий серп» описує ширший видимий стан. Не слід ототожнювати номер тітхі з назвою фази.'}
   ]},
   {title:{en:'Check the sky from your location',uk:'Спостереження зі свого міста'},paragraphs:[
    {en:'A full Moon generally rises around sunset and sets near sunrise. A first-quarter Moon is often conveniently visible in the evening, while a waning crescent is usually easier to see before dawn. Exact appearance, rise times, weather and visibility depend on your location and date. A universal calendar date is not enough to promise an observable event.',uk:'Повний Місяць зазвичай сходить поблизу заходу Сонця й заходить біля світанку. Перша чверть часто зручна для вечірніх спостережень, а спадний серп легше побачити перед світанком. Точний час, погода й видимість залежать від місця та дати. Однієї загальної календарної дати недостатньо, щоб гарантувати спостереження.'},
    {en:'For a useful routine, note the phase, Moon rise or set and your city, then check the real sky. Panchanga can supply lunar calendar context; it should not claim to predict local cloud cover. Keep astronomy measurements and traditional symbolic readings distinct even when you explore them on the same page.',uk:'Для власного щоденника запиши фазу, час сходу або заходу Місяця й місто, після чого звір дані з небом. Панчанга надає календарний контекст, але не прогнозує місцеву хмарність. Астрономічні вимірювання та традиційні символічні тлумачення варто розрізняти навіть на одній сторінці.'}
   ]}
  ],related:['panchanga-five-limbs-explained','nakshatras'],tool:'panchanga',
  references:[{label:'NASA Science · Moon Phases',url:'https://science.nasa.gov/moon/moon-phases/'}]
 },
 {slug:'sun-moon-rising-signs-compared',category:'western',minutes:8,
  title:{en:'Sun, Moon and Rising Signs: Western and Vedic Perspectives',uk:'Знаки Сонця, Місяця й асцендента: західний і ведичний погляди'},
  summary:{en:'Understand what each placement refers to, why Western and Vedic signs can disagree, and what requires a reliable birth time.',uk:'Що означають ці три положення, чому знаки в різних системах можуть не збігатися та для чого потрібен точний час народження.'},
  sections:[
   {title:{en:'Three positions, three questions',uk:'Три положення — три запитання'},paragraphs:[
    {en:'Your Sun sign is the zodiac sector occupied by the Sun at birth, while your Moon sign is the sector occupied by the Moon. The rising sign, or Ascendant (Lagna in Jyotish), is the zodiac sector crossing the eastern horizon at your recorded birth time and place. These are positional definitions before a school assigns symbolic meaning.',uk:'Знак Сонця — сектор зодіаку, де перебувало Сонце в момент народження; знак Місяця — сектор Місяця. Висхідний знак, або асцендент (Лагна у Джйотіш), — сектор, який перетинав східний горизонт у конкретний час і місці народження. Це визначення положень до будь-якого символічного тлумачення.'},
    {en:'Modern Western popular horoscopes usually emphasize the tropical Sun sign. Many Vedic/Jyotish practices give particular importance to the sidereal Moon and Lagna as well as the complete chart. Neither single sign contains every relevant placement, and a generic horoscope is not the same thing as a personal natal reading.',uk:'Популярні західні гороскопи здебільшого спираються на тропічний знак Сонця. У багатьох ведичних практиках особливу увагу приділяють сидеричним Місяцю та Лагні, а також цілісній карті. Жоден один знак не описує всі положення; загальний гороскоп не тотожний персональному аналізу натальної карти.'}
   ]},
   {title:{en:'Why two calculations may name different signs',uk:'Чому програми показують різні знаки'},paragraphs:[
    {en:'A tropical zodiac starts from the equinox and follows a season-based reference frame. A sidereal zodiac uses a selected stellar reference, with an ayanamsha defining its angular offset. Precession slowly changes the relationship between these reference frames. The same astronomical planet can therefore receive different sign labels in two internally consistent systems.',uk:'Тропічний зодіак відраховує знаки від точки рівнодення, тобто сезонного орієнтира. Сидеричний зодіак використовує обрану зоряну систему відліку, а айанамша визначає її кутове зміщення. Через прецесію співвідношення систем поступово змінюється, тому одна й та сама планета може отримати різні назви знаків у двох коректних системах.'},
    {en:'Before comparing an app or an astrologer, check: the precise date and time with time zone, birthplace, whether positions are tropical or sidereal, and which ayanamsha is used. Galaxiora’s Jyotish calculator identifies its Lahiri sidereal convention. Do not assume a discrepancy in the display is a computational error until those settings are aligned.',uk:'Перед порівнянням калькуляторів перевір дату, точний час і часовий пояс, місце народження, тропічну чи сидеричну систему й застосовану айанамшу. Калькулятор Джйотіш Galaxiora використовує сидеричну систему Лахірі. Відмінність назви знака сама по собі ще не доводить помилку розрахунку.'}
   ]},
   {title:{en:'When the birth time matters',uk:'Коли час народження критично важливий'},paragraphs:[
    {en:'The Ascendant changes over hours and depends on geographic latitude and longitude. A guessed birth time can place the Ascendant in a different sign or move house boundaries. The Moon moves far more quickly than the Sun, so near a sign boundary even the Moon sign may require a more precise birth time. Report uncertainty instead of inventing a definite Lagna.',uk:'Асцендент змінюється протягом годин і залежить від географічних координат. Приблизний час здатен дати інший висхідний знак або межі домів. Місяць рухається значно швидше за Сонце, тож поблизу межі знака і його положення може потребувати точнішого часу. Краще визнати невизначеність, ніж вигадати однозначну Лагну.'},
    {en:'A practical comparison: build one chart with verified inputs, record the Sun, Moon and Lagna with their degrees, then read how your chosen tradition interprets them. Keep the mathematical result separate from symbolic conclusions. Use the birth-chart tool to inspect the actual placements and the glossary to check unfamiliar terms.',uk:'Практичне порівняння: побудуй карту за перевіреними вхідними даними, запиши градуси Сонця, Місяця та Лагни, а потім вивчи їхні традиційні трактування. Відокремлюй математичний результат від символічного висновку. У калькуляторі можна переглянути положення, а в словнику — значення незнайомих термінів.'}
   ]}
  ],related:['sidereal-and-tropical','divisional-charts'],tool:'astrology/jyotish',
  references:[{label:'Galaxiora · Methods and accuracy',url:'https://galaxiora.com/en/methodology'}]
 }
];
export const pediaArticleBySlug=(slug:string)=>PEDIA_ARTICLES.find(a=>a.slug===slug);
