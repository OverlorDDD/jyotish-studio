import Link from 'next/link';
import type {PortalLocale} from '../../lib/brand';

type Paragraph={heading:string;body:string};
type Copy={
 eyebrow:string;heading:string;intro:string;sections:Paragraph[];
 related:string;method:string;learn:string;secondary:string;secondaryHref:string;
};
const jyotish:Record<PortalLocale,Copy>={
 uk:{
  eyebrow:'GALAXIORA · ДЖЙОТІШ',
  heading:'Як побудувати й прочитати ведичну натальну карту',
  intro:'Ведична карта показує, де стояли планети в мить вашого народження й у яких домах вони опинилися. Ось чотири речі, які допоможуть її зрозуміти.',
  sections:[
   {heading:'Які дані потрібні для точного розрахунку?',body:'Дата, місцевий час і місто. Часовий пояс того року разом із літнім часом ми підставимо самі. Асцендент змінюється приблизно кожні дві години, тому від часу залежать доми й дробові карти. Якщо знаєте лише дату, все одно побачите свої знаки.'},
   {heading:'Чим Джйотіш відрізняється від західної астрології?',body:'Західна астрологія відлічує знаки від весняного рівнодення, а Джйотіш від зір. За століття ці два відліки розійшлися приблизно на 24°, тож ваше Сонце у ведичній карті часто стоїть у попередньому знаку. Ми рахуємо цей зсув за аянамшею Лахірі, найпоширенішою в Індії.'},
   {heading:'Чому в натальній карті є 16 дробових карт?',body:'Основна карта D1 говорить про життя загалом. Решта ділять кожен знак на менші частини, щоб розглянути одну тему ближче. D9 (Навамша) розповідає про стосунки, D10 (Дашамша) про професію, D24 про навчання. Найтонша з них, D60, показує корені всієї карти. Вона змінюється приблизно що дві хвилини, тож запишіть час народження якомога точніше.'},
   {heading:'Як пов’язати накшатру й періоди Даша?',body:'Накшатра Місяця визначає, з якого періоду почалося ваше життя, а далі вони йдуть у сталому порядку й тривають від 6 до 20 років. Подивіться, де в карті стоїть планета нинішнього періоду. Теми її дому зараз на першому плані.'}
  ],
  related:'Дослідити ведичні й західні гороскопи',
  method:'Методологія обчислень Galaxiora',
  learn:'Урок: сидеричний і тропічний зодіаки',
  secondary:'Урок: періоди Вімшоттарі',
  secondaryHref:'pedia/vimshottari-life-cycle'
 },
 en:{
  eyebrow:'GALAXIORA · JYOTISH',
  heading:'How to calculate and understand a Vedic birth chart',
  intro:'A Vedic chart shows where the planets stood at the moment of your birth and which houses they fell into. Here are four things that help you understand it.',
  sections:[
   {heading:'What birth details make a calculation reliable?',body:'The date, local time and city. We fill in the time zone of that year, daylight saving included. The ascendant changes about every two hours, so the houses and divisional charts depend on the time. If you know only the date, you will still see your signs.'},
   {heading:'Why can Jyotish and Western zodiac signs differ?',body:'Western astrology counts the signs from the spring equinox, Jyotish from the stars. Over the centuries the two have drifted about 24° apart, so your Sun often stands one sign earlier in a Vedic chart. We measure this shift with the Lahiri ayanamsha, the most widely used in India.'},
   {heading:'Why does a Vedic birth chart have 16 divisional charts?',body:'The main chart, D1, speaks of life as a whole. The others divide each sign into smaller parts to look at one theme more closely. D9 (Navamsa) is about relationships, D10 (Dashamsa) about career, D24 about learning. The finest, D60, shows the roots of the whole chart. It changes about every two minutes, so enter your birth time as precisely as you can.'},
   {heading:'How are nakshatras and Dashas connected?',body:'The Moon’s nakshatra sets the period your life began with. The rest follow in a fixed order and last from 6 to 20 years. See where the planet of your current period stands in the chart. The themes of its house come first now.'}
  ],
  related:'Explore Western and Vedic horoscopes',
  method:'Our calculation methodology',
  learn:'Lesson: sidereal and tropical zodiacs',
  secondary:'Lesson: Vimshottari life periods',
  secondaryHref:'pedia/vimshottari-life-cycle'
 }
};
const panchanga:Record<PortalLocale,Copy>={
 uk:{
  eyebrow:'GALAXIORA · ПАНЧАНГА',
  heading:'Панчанга: як читати ведичний календар для свого міста',
  intro:'Панчанга описує ритм традиційного ведичного дня через п’ять анг — тітхі, накшатру, вару, нітья-йогу й карану. Оберіть дату та місто. Початок ведичного дня визначає місцевий схід Сонця, а час переходів показано за обраним часовим поясом.',
  sections:[
   {heading:'Тітхі — місячна доба',body:'Тітхі визначається зміною кутової відстані між Місяцем і Сонцем на кожні 12°. Вона не дорівнює 24 календарним годинам: початок і закінчення можуть припадати на будь-який момент місцевої доби. Шукла-пакша відповідає зростанню Місяця, Крішна-пакша — спаданню.'},
   {heading:'Накшатра — ділянка місячного шляху',body:'Традиційний зодіак ділять на 27 накшатр по 13°20′. Положення Місяця серед них підказує, яка накшатра діє на обраний момент. Значення її образу та управителя застосовують у традиційному тлумаченні; точний момент переходу обчислюється окремо.'},
   {heading:'Вара, нітья-йога й карана',body:'Вара — день тижня, що в Панчанзі пов’язаний із місцевим сходом Сонця. Нітья-йогу визначають за сумою сидеричних довгот Сонця і Місяця у відрізках 13°20′. Карана — половина тітхі, тобто кожен приріст кутової різниці на 6°. Ці елементи описують різні сторони одного дня.'},
   {heading:'Чому важливі місто й часовий пояс?',body:'Один і той самий перехід має єдиний астрономічний момент, але відображається як різний місцевий час. Схід Сонця в Києві, Лондоні й Делі також відбувається в різний час, тому календарний запис дня змінюється залежно від обраних координат. Обирайте місцевість, де плануєте подію чи практику.'}
  ],
  related:'Дослідити гороскопи',
  method:'Як ми розраховуємо календар',
  learn:'Урок: накшатри та місячний шлях',
  secondary:'Урок: сидеричний і тропічний зодіаки',
  secondaryHref:'pedia/sidereal-and-tropical'
 },
 en:{
  eyebrow:'GALAXIORA · PANCHANGA',
  heading:'How to read Panchanga for your city',
  intro:'Panchanga describes a traditional Vedic day through five limbs: Tithi, Nakshatra, Vara, Nitya Yoga and Karana. Choose a date and city in the calculator above. Local sunrise sets the start of the Vedic day. Transition times are shown in the selected time zone.',
  sections:[
   {heading:'Tithi — the lunar day',body:'A Tithi covers each 12° change in the angular separation of the Moon and Sun. It is not a fixed 24-hour civil day: its start and end can occur at any local time. Shukla Paksha is the waxing half of the lunar cycle; Krishna Paksha is the waning half.'},
   {heading:'Nakshatra — a division of the lunar path',body:'The traditional zodiac is divided into 27 Nakshatras of 13°20′ each. The Moon’s sidereal position determines the Nakshatra for a given instant. Its symbolism and planetary ruler belong to traditional interpretation; the actual boundary time is calculated separately.'},
   {heading:'Vara, Nitya Yoga and Karana',body:'Vara is the weekday associated with local sunrise in Panchanga reckoning. Nitya Yoga uses the sum of the Sun’s and Moon’s sidereal longitudes in divisions of 13°20′. Karana is half a Tithi, corresponding to every 6° increment in their angular separation. Each limb describes a different dimension of the same day.'},
   {heading:'Why do city and time zone matter?',body:'An astronomical transition occurs at one instant, but appears at different local clock times around the world. Sunrise also differs between Kyiv, London and Delhi, so the calendar entry for a given civil date can vary by location. Select the place where you intend to observe the event or practice.'}
  ],
  related:'Explore horoscopes',
  method:'How our calendar is calculated',
  learn:'Lesson: Nakshatras and the lunar path',
  secondary:'Lesson: sidereal and tropical zodiacs',
  secondaryHref:'pedia/sidereal-and-tropical'
 }
};
function Guide({locale,copy,subject}:{locale:PortalLocale;copy:Record<PortalLocale,Copy>;subject:'jyotish'|'panchanga'}){
 const c=copy[locale],prefix='/'+locale+'/';
 const lesson=subject==='jyotish'?'pedia/sidereal-and-tropical':'pedia/nakshatras';
 return <section className="as-wellness as-academy-detail" aria-label={c.heading} data-testid={'r33-'+subject+'-guide'}>
  <header className="as-wellness-section-header">
   <span className="as-overline">{c.eyebrow}</span>
   <h2>{c.heading}</h2><p>{c.intro}</p>
  </header>
  <div className="as-lesson-sections">{c.sections.map(x=><section className="as-lesson-section" key={x.heading}>
   <h3>{x.heading}</h3><p>{x.body}</p>
  </section>)}</div>
  <nav aria-label={locale==='uk'?'Корисні матеріали':'Further reading'}>
   {subject==='jyotish'&&<p><Link href={prefix+'astrology/moon-sign-vs-sun-sign'}>{locale==='uk'?'Чому ведичний знак Місяця відрізняється від західного знака Сонця?':'Why your Vedic Moon sign differs from your Western Sun sign'}</Link></p>}
   {subject==='panchanga'&&<p><Link href={prefix+'pedia/panchanga-time-by-city'}>{locale==='uk'?'Чому час Панчанги відрізняється між містами':'Why Panchanga times differ between cities'}</Link></p>}
   {subject==='panchanga'&&<p><Link href={prefix+'pedia/what-is-tithi-lunar-day'}>{locale==='uk'?'Як обчислюють тітхі':'How a tithi is calculated'}</Link></p>}
   <p><Link href={prefix+lesson}>{c.learn}</Link></p>
   <p><Link href={prefix+c.secondaryHref}>{c.secondary}</Link></p>
   {subject==='jyotish'&&<p><Link href={prefix+'pedia/vedic-ascendant-birth-time'}>{locale==='uk'?'Чому Лагна потребує точного часу':'Why the Ascendant needs an accurate birth time'}</Link></p>}
   {subject==='jyotish'&&<p><Link href={prefix+'pedia/how-to-read-vedic-d1-chart'}>{locale==='uk'?'Практичний посібник із карти D1':'A practical guide to the D1 chart'}</Link></p>}
   {subject==='jyotish'&&<p><Link href={prefix+'pedia/twelve-vedic-astrology-houses'}>{locale==='uk'?'Як знайти перший дім у карті D1 і відлічити решту від Лагни':'How to find your first house in D1 and count from the Lagna'}</Link></p>}
   {subject==='jyotish'&&<p><Link href={prefix+'astrology/divisional-charts'}>{locale==='uk'?'Усі 16 дробових карт Джйотіш — від D1 до D60':'All 16 Vedic divisional charts — D1 to D60'}</Link></p>}
   <p><Link href={prefix+'methodology'}>{c.method}</Link></p>
   {subject==='jyotish'?<p>
    <Link href={prefix+'horoscope/vedic'} prefetch={false}>{locale==='uk'?'Ведичний гороскоп за знаком Місяця':'Vedic horoscope by Moon sign'}</Link>
    {' · '}
    <Link href={prefix+'horoscope'} prefetch={false}>{locale==='uk'?'Західний гороскоп за знаком Сонця':'Western horoscope by Sun sign'}</Link>
   </p>:<p><Link href={prefix+'horoscope'}>{c.related}</Link></p>}
  </nav>
 </section>;
}
export const JyotishSearchGuide=({locale}:{locale:PortalLocale})=><Guide locale={locale} copy={jyotish} subject="jyotish"/>;
export const PanchangaSearchGuide=({locale}:{locale:PortalLocale})=><Guide locale={locale} copy={panchanga} subject="panchanga"/>;
