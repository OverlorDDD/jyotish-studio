/** Horoscope v4: the Western hub and a sign's day/week. Server-rendered from the
 * calculated sky (lib/sky); needs neither the API nor a database. */
import Link from 'next/link';
import PortalShell from '../PortalShell';
import base from './Horoscope.module.css';
import styles from './Sky.module.css';
import SkyWheel,{PLANET_GLYPH} from './SkyWheel';
import ShareRow from './ShareRow';
import BirthSign from './BirthSign';
import {MySignButton,MySignPanel} from './MySign';
import {SystemSwitch} from './HoroscopeHome';
import {elClass} from './parts';
import {pageTitle} from './SignPage';
import {dayCopy} from '../../../lib/forecast-display';
import {HORO_YEAR,SIGNS,addDays,dayLabel,glyph,hubPath,shortDay,signPath,weekdayLabel,type HoroLocale,type HoroPeriod,type SignInfo} from '../../../lib/horoscope-signs';
import {publicIndexingEnabled,publicSiteOrigin} from '../../../lib/site-indexing';
import {compatPath,pairSlug,westernScores} from '../../../lib/compatibility';
import {daySky,kyivParts,type DaySky} from '../../../lib/sky/day-sky';
import {PLANET_NAME,aspectTitle,mainAspects,readingsFor,signReading,weekFor,type SignReading} from '../../../lib/sky/reading';
import {LUNATION} from '../../../lib/sky/texts';

export const LOC_UK=['Овні','Тельці','Близнюках','Раку','Леві','Діві','Терезах','Скорпіоні','Стрільці','Козерозі','Водолії','Рибах'];
const PHASE={new:{uk:'Зараз молодик.',en:'It is the New Moon.'},waxing:{uk:'Він росте.',en:'It is waxing.'},full:{uk:'Зараз повня.',en:'It is the Full Moon.'},waning:{uk:'Він спадає.',en:'It is waning.'}};
export const inSign=(n:number,l:HoroLocale)=>l==='uk'?LOC_UK[n-1]:SIGNS[n-1].en;
const nav:readonly [HoroPeriod,string,string][]=[['today','Сьогодні','Today'],['tomorrow','Завтра','Tomorrow'],['week','Тиждень','Week'],['month','Місяць','Month'],['year',String(HORO_YEAR),String(HORO_YEAR)]];
/** A Jupiter or Saturn stay may end in another year; say which. */
export const until=(d:string,today:string,l:HoroLocale)=>d.slice(0,4)===today.slice(0,4)||Date.parse(d)-Date.parse(today)<200*864e5?shortDay(d,l):dayLabel(d,l);
export const hm=(iso:string)=>kyivParts(Date.parse(iso)).time;
export const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
/** Texts say «сьогодні»; elsewhere than on today's page the word must follow the date. */
export const onDay=(s:string,l:HoroLocale)=>l==='uk'?s.replace(/(?<![\p{L}])([Сс])ьогодні(?![\p{L}])/gu,(_,c)=>c==='С'?'Цього дня':'цього дня'):s.replace(/\b([Tt])oday\b/g,(_,c)=>c==='T'?'That day':'that day');
export const json=(v:unknown)=>JSON.stringify(v).replace(/</g,'\\u003c');

function skyLine(s:DaySky,l:HoroLocale){
 const uk=l==='uk',phase=PHASE[s.phase][l];
 if(!s.ingress)return uk?'Місяць увесь день у '+inSign(s.moonSign,l)+'. '+phase:'The Moon is in '+inSign(s.moonSign,l)+' all day. '+phase;
 return uk?'До '+hm(s.ingress.at)+' Місяць у '+inSign(s.ingress.from,l)+', далі — у '+inSign(s.ingress.to,l)+'. '+phase:
  'The Moon is in '+inSign(s.ingress.from,l)+' until '+hm(s.ingress.at)+', then in '+inSign(s.ingress.to,l)+'. '+phase;
}

const FAQ=(l:HoroLocale)=>l==='uk'?[
 {q:'Чим цей гороскоп відрізняється від звичайних?',a:'Ми показуємо причину кожної поради: яка планета, у якому місці й о котрій годині. Час подій розраховуємо для Києва, тому день має ранок, полудень і вечір, а не одну фразу на всіх.'},
 {q:'Чому в західній і ведичній астрології в мене різні знаки?',a:'Західна астрологія відлічує знаки від точки весняного рівнодення, ведична — від зір. За століття ці точки розійшлися приблизно на 24 градуси, тож Сонце у ведичній карті часто опиняється в попередньому знаку.'},
 {q:'Я народився на межі знаків. Який мій?',a:'Дата переходу Сонця щороку трохи інша. Уведіть дату народження вгорі сторінки, і ми порахуємо знак саме для вашого року. Якщо Сонце змінило знак того самого дня, вирішує час народження.'},
 {q:'Чи замінює гороскоп за знаком персональний прогноз?',a:'Ні. Тут ми знаємо про вас лише знак Сонця. Натальна карта додає асцендент, Місяць і власні періоди, тому її прогноз точніше стосується саме вас.'}
]:[
 {q:'How is this horoscope different?',a:'We show the reason behind every line: which planet, where and at what time. Event times are calculated for Kyiv, so the day has a morning, a noon and an evening rather than one phrase for everyone.'},
 {q:'Why is my sign different in Western and Vedic astrology?',a:'Western astrology counts the signs from the spring equinox point, Vedic astrology from the stars. Over the centuries the two have drifted about 24 degrees apart, so the Sun in a Vedic chart often falls in the previous sign.'},
 {q:'I was born on the cusp. Which sign am I?',a:'The Sun changes sign on slightly different dates each year. Enter your birth date at the top and we will calculate it for your year. If the Sun changed sign on that very day, the birth time decides.'},
 {q:'Does a sign horoscope replace a personal forecast?',a:'No. Here we know only your Sun sign. A birth chart adds the ascendant, the Moon and your own periods, so its forecast fits you more closely.'}
];

function HowItWorks({locale}:{locale:HoroLocale}){
 const uk=locale==='uk';
 return <section className={styles.how} aria-labelledby="how-v4"><h2 id="how-v4">{uk?'Як ми пишемо гороскоп':'How we write the horoscope'}</h2>
  <ol>
   <li><b>{uk?'Рахуємо небо.':'We calculate the sky.'}</b> {uk?'Положення планет і точний час, коли Місяць змінює знак або утворює аспект.':'Planet positions and the exact time the Moon changes sign or forms an aspect.'}</li>
   <li><b>{uk?'Прикладаємо до знака.':'We set it against the sign.'}</b> {uk?'Рахуємо доми від вашого знака: той самий Місяць для Лева й для Риб говорить про різне.':'Houses are counted from your sign, so the same Moon says different things to Leo and Pisces.'}</li>
   <li><b>{uk?'Читаємо за традицією.':'We read it by tradition.'}</b> {uk?'Тексти написані для кожного дому й кожного дня перебування Місяця в ньому. Це символічна мова астрології, а не науковий прогноз.':'Texts are written for each house and each day the Moon stays there. This is the symbolic language of astrology, not a scientific forecast.'}</li>
  </ol>
  <p><Link className={base.link} href={'/'+locale+'/methodology'}>{uk?'Методологія розрахунків':'Calculation methods'}</Link> · <Link className={base.link} href={'/'+locale+'/about'}>{uk?'Хто створює Galaxiora':'Who makes Galaxiora'}</Link></p>
 </section>;
}

export function WesternHub({locale,date}:{locale:HoroLocale;date:string}){
 const uk=locale==='uk',sky=daySky(date),signs=readingsFor(date,Date.now()),faq=FAQ(locale),aspects=mainAspects(sky,4);
 const week=Array.from({length:7},(_,i)=>daySky(addDays(date,i)));
 return <PortalShell locale={locale} active="horoscope" languagePath="horoscope">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:json({'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(f=>({'@type':'Question',name:f.q,acceptedAnswer:{'@type':'Answer',text:f.a}}))})}}/>
  <div className={base.wrap}>
   <header className={styles.hero}>
    <div className={styles.heroText}>
     <SystemSwitch locale={locale} system="western" hrefs={{western:hubPath(locale,'western'),vedic:hubPath(locale,'vedic')}}/>
     <h1>{(uk?'Гороскоп на сьогодні, ':'Horoscope for today, ')+dayLabel(date,locale).replace(/ \d{4}$/,'')}</h1>
     <p className={styles.skyLine} data-testid="sky-line">{skyLine(sky,locale)}</p>
     <BirthSign locale={locale}/>
    </div>
    <figure className={styles.heroWheel}><SkyWheel sky={sky} locale={locale}/><figcaption>{uk?'Справжні положення планет опівдні за Києвом':'Actual planet positions at noon in Kyiv'}</figcaption></figure>
   </header>
   <MySignPanel system="western" locale={locale} compact/>

   <section aria-labelledby="signs-v4"><h2 id="signs-v4" className={styles.h2}>{uk?'Що сьогодні у вашого знака':'What your sign gets today'}</h2>
    <ul className={styles.signs} data-testid="signs-v4">{SIGNS.map(s=>{const r=signs[s.n-1];return <li key={s.slug} className={elClass(s)}>
     <Link href={signPath(locale,'western',s.slug)}><span className={styles.sg} aria-hidden="true">{glyph(s)}</span>
      <span className={styles.sn}><b>{uk?s.uk:s.en}</b><small>{s.western[locale]}</small></span><strong>{r.head[locale]}</strong><span className={styles.st}>{r.step[locale]}</span></Link></li>;})}</ul>
   </section>

   <div className={styles.two}>
    <section aria-labelledby="hours-v4"><h2 id="hours-v4" className={styles.h2}>{uk?'Небо за годинами':'The sky by the hour'}</h2>
     {aspects.length||sky.ingress?<ol className={styles.hours}>
      {[...aspects.map(a=>({at:a.at,q:a.quality as string,g:PLANET_GLYPH[a.body],t:(a.body==='Sun'&&a.angle===180?LUNATION.full.title:a.body==='Sun'&&a.angle===0?LUNATION.new.title:aspectTitle(a))[locale]})),...(sky.ingress?[{at:sky.ingress.at,q:'shift',g:PLANET_GLYPH.Moon,t:(uk?'Місяць входить у знак ':'The Moon enters ')+(uk?SIGNS[sky.ingress.to-1].gen:SIGNS[sky.ingress.to-1].en)}]:[])].sort((a,b)=>a.at.localeCompare(b.at)).map(m=>
       <li key={m.at+m.t} data-q={m.q}><time dateTime={m.at}>{hm(m.at)}</time><span className={styles.dot} aria-hidden="true">{m.g+'︎'}</span><p><b>{m.t}</b></p></li>)}</ol>
      :<p className={styles.quietDay}>{uk?'Удень точних аспектів Місяця немає. Рівне тло, без різких поворотів.':'No exact lunar aspects during the day. An even background without sharp turns.'}</p>}
    </section>
    <section aria-labelledby="week-v4"><h2 id="week-v4" className={styles.h2}>{uk?'Місяць на тиждень':'The Moon this week'}</h2>
     <ol className={styles.moonWeek}>{week.map((d,i)=><li key={d.date} aria-current={i===0?'date':undefined}><time dateTime={d.date}>{i===0?(uk?'сьогодні':'today'):weekdayLabel(d.date,locale)+', '+shortDay(d.date,locale)}</time>
      <span><i aria-hidden="true">{glyph(SIGNS[d.moonSign-1])}</i> {uk?'у '+inSign(d.moonSign,locale):'in '+inSign(d.moonSign,locale)}{d.ingress&&<small>{uk?' · о '+hm(d.ingress.at)+' змінює знак':' · changes sign at '+hm(d.ingress.at)}</small>}</span></li>)}</ol>
    </section>
   </div>

   <section className={base.yearStrip} aria-labelledby="year-strip"><h2 id="year-strip">{uk?'Гороскоп на '+HORO_YEAR+' рік':'Horoscope for '+HORO_YEAR}</h2>
    <p>{uk?'Тема року, найкращі місяці та дати затемнень для вашого знака.':'The theme of the year, the best months and the eclipse dates for your sign.'}</p>
    <ul>{SIGNS.map(s=><li key={s.slug}><Link className={elClass(s)} href={signPath(locale,'western',s.slug,'year')}><span aria-hidden="true">{glyph(s)}</span>{uk?s.uk:s.en}</Link></li>)}</ul></section>
   <details className={base.yearStrip}><summary className={base.nextDay}>{uk?'Гороскоп на завтра, ':'Tomorrow’s horoscope, '}{shortDay(addDays(date,1),locale)}</summary>
    <ul>{SIGNS.map(s=><li key={s.slug}><Link prefetch={false} className={elClass(s)} href={signPath(locale,'western',s.slug,'tomorrow')}><span aria-hidden="true">{glyph(s)}</span>{uk?s.uk:s.en}</Link></li>)}</ul></details>
   <div className={base.tools}>
    <Link href={'/'+locale+'/horoscope/my-sign'} className={base.tool}><b>{uk?'Зоряний паспорт':'Star Passport'}</b><span>{uk?'Західний і ведичний знаки, Місяць і накшатра за однією датою.':'Western and Vedic signs, Moon and nakshatra from one date.'}</span></Link>
    <Link href={'/'+locale+'/horoscope/compatibility'} className={base.tool}><b>{uk?'Сумісність':'Compatibility'}</b><span>{uk?'Два знаки або дві дати народження.':'Two signs or two birth dates.'}</span></Link>
    <Link href={'/'+locale+'/astrology/jyotish'} className={base.tool}><b>{uk?'Натальна карта':'Birth chart'}</b><span>{uk?'Коли знака замало: ваша власна карта неба.':'When a sign is not enough: your own map of the sky.'}</span></Link>
   </div>
   <HowItWorks locale={locale}/>
   <section className={base.faq} aria-labelledby="horo-faq"><h2 id="horo-faq">{uk?'Часті запитання':'FAQ'}</h2>{faq.map(f=><details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>
  </div>
 </PortalShell>;
}

function Hours({r,locale,next,tomorrow}:{r:SignReading;locale:HoroLocale;next:SignReading;tomorrow:boolean}){
 const uk=locale==='uk',upcoming=next.moments[0];
 return <section aria-labelledby="hours" data-testid="sign-hours"><h2 id="hours" className={styles.h2}>{uk?'День за годинами':'The day by the hour'}</h2>
  {r.moments.length?<ol className={styles.hours}>{r.moments.map(m=><li key={m.at+m.title.en} data-q={m.kind==='shift'?'shift':m.quality}>
    <time dateTime={m.at}>{m.time}</time><span className={styles.dot} aria-hidden="true">{PLANET_GLYPH[m.body||'Moon']+'︎'}</span>
    <div><h3>{m.title[locale]}</h3><p>{dayCopy(m.text[locale],tomorrow,locale)}</p></div></li>)}</ol>
   :<p className={styles.quietDay}>{uk?'Удень Місяць не утворює точних аспектів. День рівний: настрій тримається довше, ніж зазвичай.':'The Moon makes no exact aspects during the day. An even day: the mood holds longer than usual.'}
     {upcoming&&<> {uk?'Наступна подія — '+shortDay(next.date,'uk')+' о '+upcoming.time+'.':'Next event: '+shortDay(next.date,'en')+' at '+upcoming.time+'.'}</>}</p>}
  <p className={styles.tz}>{uk?'Час київський. У момент аспекту настрій відчутний найсильніше, загалом вплив триває 2–3 години.':'Kyiv time. An aspect is felt most at its exact moment and lasts two or three hours overall.'}</p>
 </section>;
}

export function WesternSign({locale,sign,period,today}:{locale:HoroLocale;sign:SignInfo;period:'today'|'tomorrow'|'week';today:string}){
 const uk=locale==='uk',name=uk?sign.uk:sign.en,date=period==='tomorrow'?addDays(today,1):today;
 const now=Date.now(),r=signReading(sign.n,date,period==='today'?now:undefined),next=signReading(sign.n,addDays(date,1)),sky=daySky(date),week=weekFor(sign.n,today,now);
 const title=pageTitle(locale,'western',sign,period,today),path=signPath(locale,'western',sign.slug,period),origin=publicSiteOrigin();
 const crumbs=publicIndexingEnabled()&&origin?json({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Galaxiora',item:origin+'/'+locale},{'@type':'ListItem',position:2,name:uk?'Гороскопи':'Horoscopes',item:origin+hubPath(locale,'western')},{'@type':'ListItem',position:3,name,item:origin+signPath(locale,'western',sign.slug)}]}):null;
 const matches=SIGNS.filter(o=>o.n!==sign.n).map(o=>({o,pct:westernScores(sign,o).overall})).sort((a,b)=>b.pct-a.pct||a.o.n-b.o.n).slice(0,3);
 const copy=(s:string)=>dayCopy(s,period==='tomorrow',locale);
 const Week=<section aria-labelledby="week-list" data-testid="sign-next-week"><h2 id="week-list" className={styles.h2}>{uk?'Найближчі сім днів':'The next seven days'}</h2>
  <ol className={styles.days}>{week.map((d,i)=><li key={d.date}><time dateTime={d.date}><b>{i===0?(uk?'Сьогодні':'Today'):cap(weekdayLabel(d.date,locale,'long'))}</b>{shortDay(d.date,locale)}</time>
   <div><h3>{i?onDay(d.head[locale],locale):d.head[locale]}</h3><p>{(t=>i?onDay(t,locale):t)(period==='week'?d.text[locale]:d.step[locale])}</p>{period==='week'&&d.moments.length>0&&<small>{d.moments.map(m=>m.time+' '+m.title[locale]).join(' · ')}</small>}</div></li>)}</ol></section>;
 return <PortalShell locale={locale} active="horoscope" languagePath={path.slice(locale.length+2)}>
  {crumbs&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:crumbs}}/>}
  <div className={base.wrap+' '+elClass(sign)}>
   <nav className={base.crumbs} aria-label={uk?'Хлібні крихти':'Breadcrumbs'}><Link href={hubPath(locale,'western')}>{uk?'Гороскопи':'Horoscopes'}</Link> / {name}</nav>
   <nav className={base.tabs} aria-label={uk?'Період прогнозу':'Forecast period'}>{nav.map(([p,u,e])=><Link key={p} className={base.tab} href={signPath(locale,'western',sign.slug,p)} aria-current={p===period?'page':undefined}>{uk?u:e}</Link>)}</nav>
   <header className={styles.signHero}>
    <div><h1>{title}</h1>
     {period!=='week'?<><p className={styles.bigHead} data-testid="day-head">{copy(r.head[locale])}</p><p className={styles.bigText}>{copy(r.text[locale])}{r.tense&&' '+copy(r.tense[locale])}</p>
      <p className={styles.step}><b>{period==='tomorrow'?(uk?'Зробіть завтра':'Do this tomorrow'):(uk?'Зробіть сьогодні':'Do this today')}</b>{copy(r.step[locale])}</p></>
      :<p className={styles.bigText}>{uk?'Сім днів за рухом Місяця: чого чекати й коли саме.':'Seven days following the Moon: what to expect, and when.'}</p>}
     <div className={styles.signMeta}><MySignButton system="western" slug={sign.slug} locale={locale}/><span>{sign.western[locale]} · {uk?'стихія: ':'element: '}{sign.element[locale]} · {uk?'управитель: ':'ruler: '}{sign.ruler[locale]}</span></div>
    </div>
    <figure className={styles.heroWheel}><SkyWheel sky={sky} locale={locale} sign={sign.n}/><figcaption>{skyLine(sky,locale)}</figcaption></figure>
   </header>
   <div className={base.cols}><div className={base.main}>
    {period!=='week'&&<Hours r={r} next={next} locale={locale} tomorrow={period==='tomorrow'}/>}
    {period==='week'&&Week}
    <section aria-labelledby="longer" data-testid="sign-background"><h2 id="longer" className={styles.h2}>{uk?'Що триває довше':'What lasts longer'}</h2>
     <ul className={styles.longer}>{r.background.map(b=><li key={b.body}><span className={styles.dot} aria-hidden="true">{PLANET_GLYPH[b.body]+'︎'}</span><div>
      <h3>{PLANET_NAME[b.body][locale]} {uk?'у '+inSign(b.sign,locale):'in '+inSign(b.sign,locale)}<small>{(uk?'до ':'until ')+until(b.until,date,locale)}{b.retrograde?(uk?' · ретроградний рух':' · retrograde'):''}</small></h3><p>{b.text[locale]}</p></div></li>)}</ul></section>
    <ShareRow locale={locale} text={name+': '+copy(r.head[locale])} path={path}/>
    {period!=='week'&&Week}
   </div>
   <aside className={base.side} aria-label={uk?'Додатково':'More'}>
    <section className={base.panel}><h2>{uk?'Точніше саме про вас':'Closer to you'}</h2><p>{uk?'Знак Сонця — лише початок. Дата, час і місце народження дають асцендент, Місяць і власні періоди.':'The Sun sign is only the start. Birth date, time and place give your ascendant, Moon and personal periods.'}</p>
     <Link className={base.link} href={'/'+locale+'/astrology/jyotish'}>{uk?'Побудувати натальну карту →':'Build a birth chart →'}</Link><br/><Link className={base.link} href={'/'+locale+'/horoscope/my-sign'}>{uk?'Зоряний паспорт →':'Star Passport →'}</Link></section>
    <section className={base.panel}><h2>{uk?'Сумісність '+sign.gen:sign.en+' compatibility'}</h2><ul className={base.pairList}>{matches.map(({o,pct})=><li key={o.slug}><Link href={compatPath(locale,pairSlug(sign,o))}><span className={elClass(o)} aria-hidden="true">{glyph(o)}</span>{uk?o.uk:o.en}<b>{pct}%</b></Link></li>)}</ul>
     <Link className={base.link} href={compatPath(locale)}>{uk?'Перевірити іншу пару →':'Check another pair →'}</Link></section>
    <section className={base.panel}><h2>{uk?'Інші знаки':'Other signs'}</h2><nav className={base.signLinks} aria-label={uk?'Інші знаки':'Other signs'}>{SIGNS.map(s=><Link key={s.slug} href={signPath(locale,'western',s.slug,period)} className={elClass(s)} aria-current={s.slug===sign.slug?'page':undefined}><span aria-hidden="true">{glyph(s)}</span>{uk?s.uk:s.en}</Link>)}</nav></section>
   </aside></div>
  </div>
 </PortalShell>;
}
