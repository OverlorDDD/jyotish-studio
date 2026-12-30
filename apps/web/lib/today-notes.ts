/** Daily rubrics of GalaxiNews, one per topic. Built from the calculated sky and
 * from Galaxiora's own library, so they appear by themselves every day at no cost.
 * They live on the news page only: no separate thin URLs are created. */
import {daySky,kyivInstant,kyivParts,shiftDate} from './sky/day-sky.ts';
import {aspectTitle,mainAspects,PLANET_NAME} from './sky/reading.ts';
import {EFFECT,LUNATION} from './sky/texts.ts';
import {STAR_WORK} from './sky/vedic-texts.ts';
import {sidereal,starClass,vedicNow} from './sky/vedic-sky.ts';
import {nakshatraByNumber} from './nakshatra-guides.ts';
import {TAROT_LIBRARY} from './tarot-meanings.ts';
import {YOGA_PRACTICES} from './yoga-content.ts';
import {BREATHING_PATTERNS} from './breathing-patterns.ts';
import type {NewsTopic} from './news-public.ts';
type L={uk:string;en:string};
const l=(uk:string,en:string):L=>({uk,en});
export type TodayNote={topic:NewsTopic;kicker:L;title:L;text:L;href:string;link:L};
/** The fifteen lunar days: what tradition keeps each for. Rikta days (4, 9, 14) are for ending, not beginning. */
export const TITHI_NOTE:readonly L[]=[
 l('День Аґні: гарний перший крок, але невеликий.','Agni’s day: a good first step, but a small one.'),
 l('День Брахми, творця: закладають основу дому чи справи.','Day of Brahma the creator: lay the base of a home or a task.'),
 l('День Гаурі: краса, музика, подружня згода.','Gauri’s day: beauty, music, harmony of a couple.'),
 l('День Ґанеші й рікта-тітхі: прибирайте перешкоди, а нове відкладіть.','Ganesha’s day and a Rikta tithi: clear obstacles and leave new things for later.'),
 l('День нагів: лікування, навчання, увага до землі.','Day of the Nagas: healing, study, care for the earth.'),
 l('День Картікеї: рішучість і захист своїх меж.','Kartikeya’s day: resolve and protecting your limits.'),
 l('День Сонця: дорога, здоров’я, зустріч зі старшими.','The Sun’s day: roads, health, meeting elders.'),
 l('День Дурґи: сила, самозахист, без нових угод.','Durga’s day: strength and self-protection, no new deals.'),
 l('Рікта-тітхі: завершуйте важке й не починайте радісного.','A Rikta tithi: finish what is hard and don’t begin what is joyful.'),
 l('День дгарми: добрі справи й розмови з учителем.','A day of dharma: good deeds and talks with a teacher.'),
 l('Екадаші, день Вішну: легка їжа, молитва, ясний розум.','Ekadashi, Vishnu’s day: light food, prayer, a clear mind.'),
 l('День Вішну: вихід із посту, подяка, щедрість.','Vishnu’s day: breaking the fast, thanks, generosity.'),
 l('День Ками й Шиви: примирення та вечірня прадоша.','Day of Kama and Shiva: reconciliation and evening Pradosha.'),
 l('Рікта-тітхі Шиви: тиша, очищення, відпускання.','Shiva’s Rikta tithi: silence, cleansing, letting go.'),
 l('Повня: подяка, спільна трапеза, милостиня.','Full Moon: thanks, a shared meal, giving.'),
 l('Молодик: пам’ять про предків і відпочинок від справ.','New Moon: remembering ancestors and resting from affairs.')];
/** A question for the evening. Twenty-one, so a question returns after three weeks. */
export const QUESTIONS:readonly L[]=[
 l('Що сьогодні вийшло легше, ніж ви очікували?','What went easier today than you expected?'),l('Чиї слова ви досі носите в собі?','Whose words are you still carrying?'),l('Що ви робите лише тому, що так заведено?','What do you do only because it is customary?'),
 l('За що ви давно не хвалили себе?','What have you not praised yourself for in a while?'),l('Кому ви винні просту розмову?','Whom do you owe a simple talk?'),l('Що ви захищаєте, коли сердитеся?','What are you protecting when you are angry?'),
 l('Де у вашому дні є порожнє місце без справ?','Where in your day is there an empty space?'),l('Яке «так» цього тижня мало бути «ні»?','Which yes this week should have been a no?'),l('Що допомагає вам швидко прийти до тями?','What helps you come back to yourself quickly?'),
 l('Чого ви навчилися від людини, яка вас дратує?','What have you learned from someone who annoys you?'),l('Яка дрібниця робить ваш дім вашим?','Which small thing makes your home yours?'),l('Про що ви мріяли десять років тому?','What did you dream of ten years ago?'),
 l('Що варто закінчити до наступної повні?','What is worth finishing before the next Full Moon?'),l('Коли ви востаннє робили щось уперше?','When did you last do something for the first time?'),l('Кому ви можете допомогти за п’ять хвилин?','Whom can you help in five minutes?'),
 l('Що ви відкладаєте зі страху, а не від утоми?','What do you put off from fear rather than tiredness?'),l('Яке ваше правило вже застаріло?','Which of your rules is out of date?'),l('Що сьогодні було красивим?','What was beautiful today?'),
 l('На що пішли ваші найкращі години?','Where did your best hours go?'),l('Що ви знаєте про себе, чого не знають інші?','What do you know about yourself that others don’t?'),l('Що залишиться важливим через рік?','What will still matter in a year?')];
const dayNumber=(date:string)=>Math.round(Date.parse(date+'T00:00:00Z')/864e5);
/** 29 has no common factor with 78: every card appears once in 78 days. */
export const cardOfDay=(date:string)=>TAROT_LIBRARY[(dayNumber(date)*29)%TAROT_LIBRARY.length];
/** Lit part of the disc from the angle between the Moon and the Sun. */
export const moonLight=(ms:number)=>Math.round((1-Math.cos((sidereal('Moon',ms)-sidereal('Sun',ms))*Math.PI/180))*50);
export function nextLunation(date:string):{kind:'new'|'full';date:string;time:string}{
 for(let i=0;i<32;i++){const d=shiftDate(date,i),hit=daySky(d).aspects.find(a=>a.body==='Sun'&&(a.angle===0||a.angle===180));
  if(hit)return {kind:hit.angle===0?'new':'full',date:d,time:kyivParts(Date.parse(hit.at)).time};}
 throw Error('No lunation');
}
export function todayNotes(date:string,now=kyivInstant(date,12)):TodayNote[]{
 const n=dayNumber(date),sky=daySky(date),v=vedicNow(date,now),nak=nakshatraByNumber(v.star)!;
 const main=mainAspects(sky,1)[0],moon=nextLunation(date),light=moonLight(now);
 const movement=YOGA_PRACTICES.filter(p=>p.category!=='meditation'),rest=YOGA_PRACTICES.filter(p=>p.category==='meditation');
 const yoga=movement[n%movement.length],calm=rest[n%rest.length],breath=BREATHING_PATTERNS[n%BREATHING_PATTERNS.length];
 const tithi=v.tithi===30?16:(v.tithi-1)%15+1;
 const lunation=main?.body==='Sun'?main.angle===180?LUNATION.full:main.angle===0?LUNATION.new:null:null;
 const time=main?kyivParts(Date.parse(main.at)).time:'';
 const when=(d:string,l2:'uk'|'en')=>new Intl.DateTimeFormat(l2==='uk'?'uk-UA':'en-GB',{timeZone:'UTC',day:'numeric',month:'long'}).format(new Date(d+'T00:00:00Z'));
 const dot=(s:string)=>/[.!?]$/.test(s)?s:s+'.';
 return [
  {topic:'astrology',kicker:l('Аспект дня','Aspect of the day'),
   title:lunation?.title??(main?aspectTitle(main):l(PLANET_NAME.Moon.uk+' без точних аспектів',PLANET_NAME.Moon.en+' without exact aspects')),
   text:main?l('О '+time+'. '+(lunation?.text??EFFECT[main.body][main.quality][n%2]).uk,'At '+time+'. '+(lunation?.text??EFFECT[main.body][main.quality][n%2]).en):l('Рівний день: настрій тримається довше, ніж зазвичай.','An even day: the mood holds longer than usual.'),
   href:'horoscope',link:l('Гороскоп для мого знака','Horoscope for my sign')},
  {topic:'jyotish',kicker:l('Накшатра дня','Nakshatra of the day'),title:nak.name,text:STAR_WORK[starClass(v.star)],href:'nakshatra/'+nak.slug,link:l('Прочитати про зорю','Read about the star')},
  {topic:'astronomy',kicker:l('Місяць сьогодні','The Moon today'),title:l('Освітлено '+light+' %',light+'% lit'),
   text:l((moon.kind==='full'?'Повня':'Молодик')+' '+when(moon.date,'uk')+' о '+moon.time+' за Києвом.',(moon.kind==='full'?'Full Moon':'New Moon')+' on '+when(moon.date,'en')+' at '+moon.time+' Kyiv time.'),href:'panchanga',link:l('Календар неба','Sky calendar')},
  {topic:'vedic',kicker:l('Місячний день','Lunar day'),title:l('Тітхі '+tithi,'Tithi '+tithi),text:TITHI_NOTE[tithi-1],href:'panchanga',link:l('Панчанга дня','Panchanga of the day')},
  {topic:'yoga',kicker:l('Практика дня','Practice of the day'),title:yoga.title,text:l(dot(yoga.subtitle.uk),dot(yoga.subtitle.en)),href:'yoga/'+yoga.slug,link:l('Почати практику','Start the practice')},
  {topic:'meditation',kicker:l('Тиша дня','Stillness of the day'),title:n%2?calm.title:breath.title,text:n%2?l(dot(calm.subtitle.uk),dot(calm.subtitle.en)):l(dot(breath.summary.uk),dot(breath.summary.en)),href:n%2?'yoga/'+calm.slug:'yoga/gentle-breath',link:l('Сісти на кілька хвилин','Sit for a few minutes')},
  {topic:'self-development',kicker:l('Питання вечора','Question for the evening'),title:QUESTIONS[n%QUESTIONS.length],text:l('Дайте відповідь одним реченням, хоч би подумки. Завтра буде інше питання.','Answer in one sentence, even silently. Tomorrow brings another question.'),href:'my-universe',link:l('Відкрити мій всесвіт','Open My Universe')}
 ];
}
