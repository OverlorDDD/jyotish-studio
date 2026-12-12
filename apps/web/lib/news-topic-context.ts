/** Actual title evidence -> existing first-party resources.
 * No generated keywords, inferred search volume, new SEO URLs or LLM.
 * Rules are bilingual, scoped by news category and bounded to the latest
 * public items already fetched by the server. */
import {newsTitle,newsFeedDate,isOwn,type NewsItem,type NewsLocale,type NewsTopic} from './news-public.ts';
type Term={key:string;topics:readonly NewsTopic[];pattern:RegExp;label:{uk:string;en:string};note:{uk:string;en:string};href:string;link:{uk:string;en:string}};
const term=(key:string,topics:readonly NewsTopic[],pattern:RegExp,uk:string,en:string,ukNote:string,enNote:string,href:string,ukLink:string,enLink:string):Term=>({key,topics,pattern,label:{uk,en},note:{uk:ukNote,en:enNote},href,link:{uk:ukLink,en:enLink}});
const SKY=['jyotish','astrology','astronomy'] as const;
export const NEWS_CONTEXT_TERMS:readonly Term[]=[
 term('saturn',SKY,/\bsaturn\b|сатурн|\bshani\b|шані/iu,'Сатурн','Saturn','Положення Сатурна в сидеричному зодіаку можна звірити з календарем; астрологічні трактування залежать від традиції.','Compare Saturn’s sidereal position with the calendar; astrological interpretations depend on the tradition.','panchanga','Календар Панчанги','Panchanga calendar'),
 term('retrograde',SKY,/retrograd|ретроград/iu,'Ретроградний рух планет','Planetary retrograde motion','Ретроградність — видима зміна напряму руху на небі відносно зір. Календар Galaxiora показує розраховані переходи.','Retrograde motion is an apparent reversal of motion against the stars. Galaxiora’s calendar provides calculated transitions.','panchanga','Перевірити календар','Check the calendar'),
 term('eclipse',SKY,/eclipse|затемнен/iu,'Сонячні та місячні затемнення','Solar and lunar eclipses','Час затемнення й місце його видимості — різні характеристики; перевіряйте їх окремо.','An eclipse’s time and where it is visible are different properties; check them separately.','eclipses/2027','Календар затемнень 2027','2027 eclipse calendar'),
 term('moon-phase',SKY,/full moon|new moon|moon phases?|(?:first|last|third) quarter moon|lunar quarter|supermoon|чверт.{0,15}місяц|повн[яі]|молодик|фаз[аиу] місяця|супермісяц/iu,'Фази Місяця','Moon phases','Фази Місяця залежать від взаємного положення Сонця, Землі й Місяця. Панчанга також показує тітхі.','Moon phases depend on the relative positions of the Sun, Earth and Moon. Panchanga also displays tithi.','pedia/moon-phases-and-lunar-calendar','Фази Місяця та місячний календар','Moon phases and the lunar calendar'),
 term('nakshatra',['jyotish','astrology','vedic'],/nakshatra|накшатр/iu,'Накшатри','Nakshatras','У Джйотіш 27 накшатр ділять сидеричний зодіак на ділянки по 13°20′.','In Jyotish, 27 nakshatras divide the sidereal zodiac into 13°20′ segments.','nakshatra','Довідник 27 накшатр','Guide to 27 nakshatras'),
 term('birth-chart',['jyotish','astrology'],/natal chart|birth chart|натальн.{0,10}карт|карт.{0,5}народжен/iu,'Натальні карти','Birth charts','Для розрахунку натальної карти потрібні дата, час і місце народження; традиції можуть використовувати різні зодіаки.','A birth chart requires date, time and place of birth; traditions may use different zodiacs.','astrology/jyotish','Розрахунок натальної карти','Birth chart calculator'),
 term('panchanga',['jyotish','vedic','astrology'],/panchang|panchanga|tithi|панчанг|тітхі|титхі|muhurat|мухурт/iu,'Панчанга та тітхі','Panchanga and tithi','Панчанга об’єднує тітхі, накшатру, йогу, карану та день тижня. Час переходів залежить від місцевого часового поясу.','Panchanga combines tithi, nakshatra, yoga, karana and weekday. Local clock times depend on the time zone.','panchanga','Відкрити Панчангу','Open Panchanga'),
 term('arcana',['tarot'],/major arcana|minor arcana|arcana|аркан/iu,'Аркани Таро','Tarot arcana','У класичній 78-картковій колоді є 22 Старші та 56 Молодших арканів.','A classic 78-card deck has 22 Major and 56 Minor Arcana.','tarot/cards','Бібліотека карт Таро','Tarot card library'),
 term('tarot-spreads',['tarot'],/tarot spread|card spread|розклад.{0,12}таро|таро.{0,12}розклад/iu,'Розклади Таро','Tarot spreads','Значення позиції карти в розкладі й традиційна символіка карти — окремі складові інтерпретації.','The card’s position and its traditional symbolism are distinct parts of an interpretation.','tarot','Інструмент розкладів','Tarot reading tool'),
 term('pranayama',['yoga','meditation'],/pranayama|breathwork|breathing exercise|пранаям|дихальн.{0,12}вправ/iu,'Пранаяма та дихальні вправи','Pranayama and breathing exercises','Дихальні практики мають різні ритми; починайте з комфортного дихання без примусу.','Breathing practices use different rhythms; begin with comfortable, unforced breathing.','yoga','Дихальні практики Galaxiora','Galaxiora breathing practices'),
 term('asana',['yoga'],/\basana|hatha yoga|хатха|асан/iu,'Асани й хатха-йога','Asanas and Hatha yoga','Асани — положення тіла в йозі. Варіант практики слід підбирати відповідно до власних можливостей.','Asanas are yoga postures. Choose variations suited to your own abilities.','yoga','Практики йоги','Yoga practices'),
 term('mindfulness',['meditation','self-development'],/mindful|усвідомленіст|уважност/iu,'Усвідомленість','Mindfulness','Практика уважності спрямовує увагу на теперішній досвід; її не потрібно ототожнювати з медичним лікуванням.','Mindfulness directs attention to present experience; it is not a substitute for medical treatment.','yoga','Практики уваги','Mindfulness practices'),
 term('mantra',['vedic','meditation','yoga'],/mantra|мантр/iu,'Мантри','Mantras','Мантри мають різні значення та способи використання залежно від традиції.','Mantras have different meanings and uses depending on the tradition.','pedia/glossary','Глосарій традицій','Glossary of traditions'),
 term('vedanta',['vedic','self-development','meditation'],/vedanta|upanishad|bhagavad[ -]gita|ведант|упанішад|бгаґавад|бхагавад/iu,'Ведична філософія','Vedic philosophy','Веданта спирається на тексти Упанішад та інші джерела; різні школи по-різному трактують їхню філософію.','Vedanta draws on the Upanishads and other texts; different schools interpret their philosophy differently.','pedia','GalaxiPedia','GalaxiPedia'),
 term('habits',['self-development'],/\bhabits?\b|personal boundaries|self.compassion|звичк|особист.{0,8}меж|самоспівчут/iu,'Звички й саморозвиток','Habits and personal growth','Рефлексія та маленькі повторювані дії — різні підходи до роботи зі звичками.','Reflection and small repeated actions are different approaches to working with habits.','pedia','Матеріали GalaxiPedia','GalaxiPedia resources')
];
/** Permanent references on existing topic hubs, independent of today's headlines. */
const REFERENCE_KEYS:Record<NewsTopic,readonly string[]>={jyotish:['nakshatra','birth-chart','panchanga'],astrology:['birth-chart','retrograde','saturn'],astronomy:['moon-phase','eclipse','retrograde'],tarot:['arcana','tarot-spreads'],yoga:['pranayama','asana'],meditation:['mindfulness','pranayama','mantra'],vedic:['vedanta','mantra','panchanga'],'self-development':['habits','mindfulness']};
export function topicReferenceTerms(topic:NewsTopic){return REFERENCE_KEYS[topic].flatMap(key=>NEWS_CONTEXT_TERMS.filter(t=>t.key===key&&t.topics.includes(topic)));}
function matches(item:NewsItem,locale:NewsLocale,t:Term){
 const title=newsTitle(item,locale);
 return Boolean(title&&t.topics.includes(item.topic)&&t.pattern.test(title+' '+item.title));
}
export function storyContextTerms(item:NewsItem,locale:NewsLocale){return NEWS_CONTEXT_TERMS.filter(t=>matches(item,locale,t)).slice(0,2);}
export function activeNewsTopics(items:readonly NewsItem[],locale:NewsLocale,now=Date.now()){
 const seen=new Set<string>(),recent=items.filter(i=>{
  if(seen.has(i.id)||!newsTitle(i,locale)||(!isOwn(i)&&i.publishedAccuracy!=='published'))return false;
  // Recent archive imports are not evidence of current publication demand.
  if(!isOwn(i)&&i.portalPublishedAt)return false;
  const date=Date.parse(i.publishedAt);if(!Number.isFinite(date)||date>now||now-date>7*86400000)return false;
  seen.add(i.id);return true;
 }).slice(0,48);
 return NEWS_CONTEXT_TERMS.map(term=>({term,stories:recent.filter(i=>matches(i,locale,term))}))
  .filter(g=>g.stories.length>0).sort((a,b)=>b.stories.length-a.stories.length||a.term.key.localeCompare(b.term.key))
  .slice(0,4).map(g=>({...g,stories:g.stories.slice(0,2)}));
}

/** Emerging terms come only from visible localized headlines, not synthetic
 * keywords. Require two independent external publishers and two story IDs,
 * skip generic/promotion tokens and show a bounded useful reading group.
 * Never create indexable URLs from arbitrary phrases or infer search volume. */
const COMMON=new Set(('the a an in on at of to for by with from and or as is are be was were how what why when new today latest guide news story astrology jyotish tarot yoga meditation vedic astronomy personal about your you this that these those more best tips ways all learn discover understanding practice practices daily weekly monthly horoscope reading reads card cards first world full free | в у на з зі із до від для про та і й або як що чому коли це цей ця ці ваш ваша ваші нові новий нова останні новини матеріал матеріали джйотиш астрологія таро йога медитація астрономія ведична практика практики гороскоп щодня тиждень місяць сьогодні безкоштовно поради').split(/\s+/).filter(Boolean));
const commercial=/\b(?:coupon|discount|sale|register|enroll|offer|promo|buy now)\b|знижк|реєстрац|розпродаж|акці[яї]/iu;
function headlinePhrases(title:string){
 const out=new Map<string,string>();
 // Don't bridge punctuation or manufacture a phrase from separated words.
 for(const part of title.normalize('NFKC').split(/[^\p{L}\p{M}\p{N}'’ʼ\s-]+/u)){
  const tokens=part.match(/[\p{L}\p{M}]+(?:['’ʼ-][\p{L}\p{M}]+)*/gu)||[];
  for(let n=3;n>=2;n--)for(let i=0;i+n<=tokens.length;i++){
   const span=tokens.slice(i,i+n),key=span.join(' ').toLocaleLowerCase('en-US').replace(/[’ʼ]/g,"'");
   if(span.some(w=>w.length<3||COMMON.has(w.toLocaleLowerCase('en-US')))||key.length<12||key.length>64)continue;
   out.set(key,span.join(' '));
  }
 }
 return out;
}
export function emergingNewsPhrases(items:readonly NewsItem[],locale:NewsLocale,now=Date.now(),excluded:ReadonlySet<string>=new Set()){
 const seen=new Set<string>(),groups=new Map<string,{label:string;stories:NewsItem[];publishers:Set<string>}>();
 for(const item of items.slice(0,48)){
  if(seen.has(item.id)||excluded.has(item.id)||isOwn(item)||item.publishedAccuracy!=='published')continue;
  // Archive additions remain useful but are not evidence of emerging news.
  const date=Date.parse(item.publishedAt),title=newsTitle(item,locale);
  if(!title||!Number.isFinite(date)||date>now||now-date>7*86400000||commercial.test(title))continue;
  seen.add(item.id);
  let publisher:string;
  try{publisher=new URL(item.url).hostname.toLowerCase().replace(/^www\./,'');}catch{continue;}
  if(!publisher)continue;
  for(const [key,label] of headlinePhrases(title)){
   let group=groups.get(key);if(!group){group={label,stories:[],publishers:new Set()};groups.set(key,group);}
   if(group.publishers.has(publisher))continue;
   group.publishers.add(publisher);group.stories.push(item);
  }
 }
 const ranked=[...groups.entries()].filter(([,g])=>g.publishers.size>=2)
  .sort(([a,x],[b,y])=>y.publishers.size-x.publishers.size||b.split(' ').length-a.split(' ').length||a.localeCompare(b));
 const output:{key:string;label:string;stories:NewsItem[]}[]=[],used=new Set<string>();
 for(const [key,g] of ranked){
  if(output.length>=2)break;
  if(output.some(x=>x.key.includes(key)||key.includes(x.key)))continue;
  const stories=g.stories.filter(x=>!used.has(x.id)).slice(0,2);
  if(stories.length<2)continue;
  stories.forEach(x=>used.add(x.id));output.push({key,label:g.label,stories});
 }
 return output;
}
