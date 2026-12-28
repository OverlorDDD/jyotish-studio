/**
 * G3.2.3: small, reviewed, original topic bridges. No page factory or dynamic
 * city/date routes; every destination already exists in the main sitemap.
 */
export type OrganicLocale='uk'|'en';
export type OrganicKind='jyotish'|'panchanga'|'tarot';
export type Localized={uk:string;en:string};
export type OrganicIntent={
 id:OrganicKind;toolPath:string;keywords:readonly string[];
 heading:Localized;intro:Localized;steps:readonly Localized[];
 guides:readonly {path:string;label:Localized}[];
};
export const ORGANIC_INTENTS:readonly OrganicIntent[]=[
 {
  id:'jyotish',toolPath:'astrology/jyotish',
  keywords:['vedic birth chart','birth chart','kundli','lagna','ascendant','navamsha','dasha','jyotish','джйотіш','натальна карта','лагна','накшатра'],
  heading:{en:'Read your Vedic chart, not just your zodiac label',uk:'Як читати натальну карту, а не лише назву знака'},
  intro:{en:'Start with an accurate birth time and place. Begin with the Moon and Ascendant in D1, then explore any of the 15 other Shodashavarga divisions according to your question; D60 natal houses remain provisional. A changed time zone or location can change the rising degree.',uk:'Почніть із точних часу й місця народження. Спершу подивіться на Місяць і Лагну в D1, а потім на ту з решти 15 варг, яка відповідає вашому запитанню; доми D60 залишаються попередніми. Помилка часового поясу чи міста може змінити градус асцендента.'},
  steps:[
   {en:'Enter the correct local birth time and birthplace; check the historical time zone.',uk:'Введіть місцевий час і місце народження, перевірте історичний часовий пояс.'},
   {en:'Review the D1 Moon sign, Lagna and Nakshatra, then choose the relevant chart from all 16 divisions.',uk:'Перевірте місячний знак, Лагну й накшатру в D1, а потім оберіть потрібну з 16 варг.'},
   {en:'Use the calculated positions and stated method when comparing two websites.',uk:'Порівнюючи два сайти, зіставте вихідні дані, розраховані положення та методику.'}
  ],
  guides:[
   {path:'pedia/vedic-ascendant-birth-time',label:{en:'Why the Ascendant needs an accurate birth time',uk:'Чому Лагна потребує точного часу'}},
   {path:'pedia/how-to-read-vedic-d1-chart',label:{en:'A practical guide to the D1 chart',uk:'Практичний посібник із карти D1'}}
  ]
 },
 {
  id:'panchanga',toolPath:'panchanga',
  keywords:['panchang','panchanga','tithi','nakshatra','rahu kalam','sunrise','vedic calendar','панчанга','тітхі','накшатра','раху-калам','місячний календар'],
  heading:{en:'Find today’s Panchanga for your city — and read its timing',uk:'Дізнайтеся Панчангу для свого міста та зрозумійте час подій'},
  intro:{en:'Tithi follows the lunar cycle. Local sunrise marks the start of the Vedic day. The timing guidance draws on Panchanga and traditional Muhurta rules.',uk:'Тітхі відображає місячний цикл. Місцевий схід Сонця визначає початок ведичного дня. Поради щодо часу спираються на Панчангу та традиційні правила мухурти.'},
  steps:[
   {en:'Choose your city, or take it from your birth chart.',uk:'Оберіть місто або візьміть його з натальної карти.'},
   {en:'Choose an activity and compare its suggested hours with your plans. The colours show when tradition favours starting something new or continuing what you have already begun.',uk:'Оберіть справу й звірте її рекомендовані години зі своїми планами. Кольори позначають, коли за традицією краще починати нове або продовжувати розпочате.'},
   {en:'Plan ahead with the month calendar and the upcoming festivals.',uk:'Плануйте наперед за календарем місяця й найближчими святами.'}
  ],
  guides:[
   {path:'pedia/panchanga-time-by-city',label:{en:'Why Panchanga times differ by city',uk:'Чому час Панчанги відрізняється між містами'}},
   {path:'pedia/what-is-tithi-lunar-day',label:{en:'How a Tithi is calculated',uk:'Як обчислюють тітхі'}}
  ]
 },
 {
  id:'tarot',toolPath:'tarot',
  keywords:['tarot','tarot reading','tarot spread','tarot cards','rider waite','major arcana','таро','розклад таро','значення карт','аркани'],
  heading:{en:'Understand the cards before drawing a Tarot spread',uk:'Розберися зі значеннями карт перед розкладом Таро'},
  intro:{en:'A Tarot card is interpreted in the context of its position and the other cards, not as one universal prediction. Browse the GalaxiTarot library and try a free spread as a guest. An account saves your reading history across devices.',uk:'Значення карти Таро залежить від її позиції та сусідніх карт, а не від одного універсального прогнозу. Переглядайте бібліотеку GalaxiTarot і робіть безкоштовні розклади без реєстрації. Увійдіть, щоб зберігати історію розкладів на різних пристроях.'},
  steps:[
   {en:'Read the upright and reversed symbolism in the card library.',uk:'Прочитай прямі та перевернуті значення в бібліотеці карт.'},
   {en:'Choose a one-, three- or ten-card spread for the level of context you want.',uk:'Оберіть розклад на одну, три або десять карт залежно від запитання.'},
   {en:'Start as a guest. Sign in if you want to revisit the reading on another device.',uk:'Почніть без реєстрації. Увійдіть, якщо захочете відкрити розклад на іншому пристрої.'}
  ],
  guides:[
   {path:'tarot/cards',label:{en:'Browse the 78 Tarot cards',uk:'Переглянути 78 карт Таро'}},
   {path:'tarot/cards/moon',label:{en:'The Moon card: symbolism and context',uk:'Карта Місяць: символіка та контекст'}}
  ]
 }
];
export function organicIntentForQuery(query:string):OrganicKind|null{
 if(typeof query!=='string'||query.length>200)return null;
 const normalized=query.toLocaleLowerCase().replace(/[\u2010-\u2015]/g,'-').trim();
 for(const entry of ORGANIC_INTENTS){
  if(entry.keywords.some(k=>normalized.includes(k)))return entry.id;
 }
 return null;
}
