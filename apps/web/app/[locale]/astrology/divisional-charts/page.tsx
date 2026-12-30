import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import PortalShell from '../../../components/PortalShell';
import {isPortalLocale} from '../../../../lib/brand';
import {indexRobots,publicIndexingEnabled,publicSiteOrigin} from '../../../../lib/site-indexing';
import {SHODASHAVARGA,exampleLine} from '../../../../lib/shodashavarga-content';
import styles from './DivisionalCharts.module.css';

type Locale='uk'|'en';
type Props={params:Promise<{locale:string}>};
const PATH='astrology/divisional-charts';
const COPY={
 en:{
  title:'Divisional Charts in Jyotish: D9, D10 and All 16 | Galaxiora',
  desc:'What each of the 16 divisional charts shows, from D1 to D60: meaning, how to read it and a worked example. Calculate your Navamsa and Dashamsa for free.',
  eyebrow:'JYOTISH · 16 CHARTS',
  h1:'Divisional charts in Jyotish: all 16, from D1 to D60',
  intro:'A birth chart shows life as a whole. A divisional chart, or varga, takes one topic and looks closer: D9 (Navamsa) is for relationships, D10 (Dashamsa) for career, D4 for the home. Here is what each of the 16 charts shows, how to read it, and an example.',
  action:'Calculate my 16 charts for free',
  steps:'How to read a divisional chart',
  stepList:['Ask one question. “What about my work?” is better than “what does D10 say?”.','Find the house of this topic in D1, the planet that rules it and the sign it stands in. For work it is the tenth house.','Find the same planet in the divisional chart. In its own or exalted sign it gains support; in its debilitated sign the topic needs more effort.','Compare the two charts. If both say the same, you can rely on it. If they argue, D1 shows what was given, and the divisional chart shows how it unfolds.'],
  origin:'All sixteen are calculated from the same planetary positions. Each sign of 30° is split into parts, and every part is assigned a sign of its own. The set is called Shodashavarga, “sixteen divisions”, and is described in the Brihat Parashara Hora Shastra.',
  table:'All 16 charts in one table',
  th:['Chart','What it is about','Size of a part','Ascendant changes in'],
  tableNote:'The last column shows how precise the birth time must be: the time is an average, because signs rise at different speeds. Planets change their sign in these charts far more slowly than the Ascendant.',
  cards:'What each chart shows',
  how:'How to read it',example:'Example',build:'Calculate your ',
  accuracy:'How we calculate',
  accuracyText:'Planet positions come from Swiss Ephemeris, the sidereal zodiac uses the Lahiri ayanamsa, and the charts follow the rules of Parashara. D2 uses the Sun and Moon halves, D30 its five unequal parts. If you do not know your exact birth time, mark it in the form: we then leave D60 out, and conclusions about houses are less certain.',
  method:'Read the calculation methodology',
  faq:'Common questions',
  qa:[
   ['Which divisional chart shows marriage?','D9, the Navamsa. It is read together with the seventh house of D1 and Venus. D9 alone neither promises nor cancels a marriage.'],
   ['What is a vargottama planet?','A planet that stands in the same sign in D1 and D9. It is considered steady: its qualities show clearly and do not depend much on circumstances.'],
   ['Can I read D9 or D10 without the birth chart?','No. A divisional chart refines what D1 already shows. Read separately, it easily leads to a wrong conclusion.'],
   ['What if D1 and a divisional chart disagree?','That happens often and is not an error. A strong planet in D1 and a weak one in D10 may mean an easy start in work and a long road to a result. The reverse means a hard start and a good result later.'],
   ['How precise must the birth time be?','For D9 and D10, about five minutes is usually enough, unless the Ascendant is close to the edge of a part. For D45 and D60 you need the minute.'],
   ['Is the calculation free?','Yes, all 16 charts are free and need no sign-up. Enter the date, time and place of birth.']],
  read:'Lesson: how to compare divisional charts with D1',
  note:'These meanings come from the tradition of Jyotish. They describe tendencies and do not guarantee events. The examples are invented and calculated with our own calculator.',
  crumb:'Birth chart',here:'Divisional charts'
 },
 uk:{
  title:'Дробові карти Джйотіш: навамша D9, D10 і всі 16 | Galaxiora',
  desc:'Що показує кожна з 16 дробових карт, від D1 до D60: значення, як читати й приклад. Розрахуйте свою навамшу та дашамшу безкоштовно.',
  eyebrow:'ДЖЙОТІШ · 16 КАРТ',
  h1:'Дробові карти Джйотіш: усі 16, від D1 до D60',
  intro:'Натальна карта показує життя загалом. Дробова карта, або варга, бере одну тему й дивиться ближче: D9 (навамша) про стосунки, D10 (дашамша) про роботу, D4 про дім. Нижче пояснюємо, що показує кожна з 16 карт, як її читати, і даємо приклад.',
  action:'Безкоштовно розрахувати всі 16 карт',
  steps:'Як читати дробову карту',
  stepList:['Поставте одне запитання. «Що з моєю роботою?» краще, ніж «що каже D10?».','Знайдіть у D1 дім цієї теми, планету, яка ним керує, і знак, де вона стоїть. Для роботи це десятий дім.','Знайдіть ту саму планету в дробовій карті. У власному знаку або в екзальтації вона має підтримку. У знаку падіння тема просить більше праці.','Порівняйте дві карти. Якщо обидві кажуть одне, на це можна спертися. Якщо сперечаються, D1 показує, що дано, а дробова карта, як це розкривається.'],
  origin:'Усі шістнадцять рахують за тими самими положеннями планет. Кожен знак завдовжки 30° ділять на частини, і кожній частині відповідає свій знак. Набір називається Шодашаварга, «шістнадцять поділів», його описано в «Бріхат Парашара Хора Шастрі».',
  table:'Усі 16 карт в одній таблиці',
  th:['Карта','Про що вона','Розмір частини','Лагна змінюється за'],
  tableNote:'Останній стовпчик підказує, наскільки точним має бути час народження. Це середнє значення, бо знаки сходять із різною швидкістю. Планети змінюють знак у цих картах значно повільніше за Лагну.',
  cards:'Що показує кожна карта',
  how:'Як читати',example:'Приклад',build:'Розрахувати свою ',
  accuracy:'Як ми рахуємо',
  accuracyText:'Положення планет беремо зі Swiss Ephemeris, сидеричний зодіак рахуємо за аянамшею Лахірі, а карти будуємо за правилами Парашари. У D2 це половини Сонця й Місяця, у D30 п’ять нерівних частин. Якщо не знаєте точного часу народження, позначте це у формі: тоді ми не враховуємо D60, а висновки про доми менш певні.',
  method:'Методологія розрахунків',
  faq:'Поширені запитання',
  qa:[
   ['Яка дробова карта показує шлюб?','D9, навамша. Її читають разом із сьомим домом D1 і Венерою. Сама D9 шлюбу не обіцяє й не скасовує.'],
   ['Що таке варготтама?','Так називають планету, яка в D1 і D9 стоїть в одному знаку. Її вважають стійкою: її якості видно чітко, і вони мало залежать від обставин.'],
   ['Чи можна читати D9 або D10 без натальної карти?','Ні. Дробова карта уточнює те, що вже видно в D1. Окремо від неї легко дійти хибного висновку.'],
   ['Що робити, якщо D1 і дробова карта сперечаються?','Так буває часто, і це не помилка. Сильна планета в D1 і слабка в D10 може означати легкий старт у роботі й довгу дорогу до результату. Навпаки, слабка в D1 і сильна в D10 говорить про важкий початок і добрий результат згодом.'],
   ['Наскільки точним має бути час народження?','Для D9 і D10 зазвичай досить точності до п’яти хвилин, якщо Лагна не стоїть біля межі частини. Для D45 і D60 потрібна хвилина.'],
   ['Чи безкоштовний розрахунок?','Так, усі 16 карт безкоштовні й без реєстрації. Потрібні дата, час і місце народження.']],
  read:'Урок: як порівнювати дробові карти з D1',
  note:'Ці значення взято з традиції Джйотіш. Вони описують схильності й не гарантують подій. Приклади вигадані й обчислені нашим калькулятором.',
  crumb:'Натальна карта',here:'Дробові карти'
 }
} as const;
export const dynamicParams=false;
export function generateStaticParams(){return [{locale:'en'},{locale:'uk'}];}
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale}=await params;if(!isPortalLocale(locale))return {};
 const c=COPY[locale],p='/'+locale+'/'+PATH;
 return {title:c.title,description:c.desc,robots:indexRobots(),
  alternates:{canonical:p,languages:{en:'/en/'+PATH,uk:'/uk/'+PATH,'x-default':'/en/'+PATH}},
  openGraph:{images:['/'+locale+'/astrology/jyotish/opengraph-image'],type:'article',title:c.title,description:c.desc,url:p,siteName:'Galaxiora'}};
}
export default async function DivisionalCharts({params}:Props){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();
 const lang=locale as Locale,c=COPY[lang],origin=publicSiteOrigin();
 const structured=publicIndexingEnabled()&&origin?JSON.stringify({
  '@context':'https://schema.org','@type':'WebPage',
  name:c.h1,description:c.desc,url:origin+'/'+lang+'/'+PATH,inLanguage:lang,
  isPartOf:{'@type':'WebSite',name:'Galaxiora',url:origin},
  mainEntity:{'@type':'ItemList',numberOfItems:16,itemListElement:
   SHODASHAVARGA.map((entry,i)=>({'@type':'ListItem',position:i+1,
    name:'D'+entry.division+' '+entry.name[lang],
    url:origin+'/'+lang+'/'+PATH+'#d'+entry.division}))}
 }).replace(/</g,'\\u003c'):null;
 return <PortalShell locale={lang} active="astrology" languagePath={PATH}>
  {structured&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:structured}}/>}
  <article className={styles.page} data-testid="g4-shodashavarga-guide">
   <nav className={styles.breadcrumb} aria-label={lang==='uk'?'Навігація':'Breadcrumb'}>
    <Link href={'/'+lang+'/astrology/jyotish'}>{c.crumb}</Link> / {c.here}
   </nav>
   <header className={styles.hero}>
    <span className={styles.eyebrow}>{c.eyebrow}</span>
    <h1>{c.h1}</h1>
    <p>{c.intro}</p>
    <Link className={styles.primary} href={'/'+lang+'/astrology/jyotish#birth-details'}>{c.action}</Link>
   </header>
   <section className={styles.context} aria-labelledby="varga-steps">
    <h2 id="varga-steps">{c.steps}</h2>
    <ol className={styles.steps}>{c.stepList.map(x=><li key={x}>{x}</li>)}</ol>
    <p>{c.origin}</p>
    <p><Link href={'/'+lang+'/pedia/divisional-charts'}>{c.read}</Link></p>
   </section>
   <section className={styles.context} aria-labelledby="varga-table">
    <h2 id="varga-table">{c.table}</h2>
    <div className={styles.tableWrap} role="region" aria-labelledby="varga-table" tabIndex={0}><table>
     <thead><tr>{c.th.map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead>
     <tbody>{SHODASHAVARGA.map(v=><tr key={v.division}><th scope="row"><a href={'#d'+v.division}>D{v.division} {v.name[lang]}</a></th><td>{v.theme[lang]}</td><td>{v.part[lang]}</td><td>{v.holds[lang]}</td></tr>)}</tbody>
    </table></div>
    <p>{c.tableNote}</p>
   </section>
   <section className={styles.catalog} aria-labelledby="varga-cards">
    <h2 id="varga-cards">{c.cards}</h2>
    <div className={styles.grid}>
     {SHODASHAVARGA.map(v=><section key={v.division} id={'d'+v.division}
      className={styles.card} aria-labelledby={'varga-title-'+v.division}>
       <h3 id={'varga-title-'+v.division}>D{v.division} {v.name[lang]}: {v.theme[lang].charAt(0).toLowerCase()+v.theme[lang].slice(1)}</h3>
       <p>{v.what[lang]}</p>
       <p><b>{c.how}.</b> {v.how[lang]}</p>
       <p className={styles.example}>{v.example&&<><b>{c.example}.</b> {exampleLine(v,lang)} </>}{v.exampleText[lang]}</p>
       <Link href={'/'+lang+'/astrology/jyotish#varga-d'+v.division}>{c.build}D{v.division}</Link>
      </section>)}
    </div>
   </section>
   <section className={styles.context} aria-labelledby="varga-method">
    <h2 id="varga-method">{c.accuracy}</h2>
    <p>{c.accuracyText}</p>
    <p><Link href={'/'+lang+'/methodology'}>{c.method}</Link></p>
   </section>
   <section className={styles.faq} aria-labelledby="varga-faq">
    <h2 id="varga-faq">{c.faq}</h2>
    {c.qa.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}
   </section>
   <p className={styles.note}>{c.note}</p>
   <div className={styles.actions}>
    <Link className={styles.primary} href={'/'+lang+'/astrology/jyotish#birth-details'}>{c.action}</Link>
   </div>
  </article>
 </PortalShell>;
}
