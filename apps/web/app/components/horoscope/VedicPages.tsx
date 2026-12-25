/** Vedic horoscope v4: the hub and a Moon sign's day, week and month.
 * Server-rendered from the sidereal sky (lib/sky/vedic-sky); no API call. */
import Link from 'next/link';
import PortalShell from '../PortalShell';
import base from './Horoscope.module.css';
import styles from './Sky.module.css';
import v from './Vedic.module.css';
import SkyWheel,{PLANET_GLYPH} from './SkyWheel';
import ShareRow from './ShareRow';
import {MySignButton,MySignPanel} from './MySign';
import {SystemSwitch} from './HoroscopeHome';
import {elClass} from './parts';
import {pageTitle} from './SignPage';
import {LOC_UK,cap,hm,inSign,json,onDay,until} from './WesternPages';
import {dayCopy,rashiName} from '../../../lib/forecast-display';
import {MOON_SIGN_GUIDES} from '../../../lib/moon-sign-guides';
import {HORO_YEAR,SIGNS,addDays,dayLabel,dayList,glyph,hubPath,monthSpan,shortDay,signPath,weekdayLabel,type HoroLocale,type HoroPeriod,type SignInfo} from '../../../lib/horoscope-signs';
import {nakshatraByNumber} from '../../../lib/nakshatra-guides';
import {publicIndexingEnabled,publicSiteOrigin} from '../../../lib/site-indexing';
import {daySky,kyivParts} from '../../../lib/sky/day-sky';
import {goodDays,nextChandrashtama,vedicAll,vedicDay,vedicNow,vedicReading,type VedicDay,type VedicReading} from '../../../lib/sky/vedic-sky';
import {GRAHA_NAME,GRAHA_SANSKRIT,TARA,type Graha} from '../../../lib/sky/vedic-texts';

const nav:readonly [HoroPeriod,string,string][]=[['today','Сьогодні','Today'],['tomorrow','Завтра','Tomorrow'],['week','Тиждень','Week'],['month','Місяць','Month'],['year',String(HORO_YEAR),String(HORO_YEAR)]];
const star=(n:number,l:HoroLocale)=>nakshatraByNumber(n)!.name[l];
const StarLink=({n,locale}:{n:number;locale:HoroLocale})=><Link href={'/'+locale+'/nakshatra/'+nakshatraByNumber(n)!.slug}>{star(n,locale)}</Link>;
const TITHI:Record<HoroLocale,string[]>={
 uk:['Пратіпада','Двітія','Трітія','Чатурті','Панчамі','Шашті','Саптамі','Аштамі','Навамі','Дашамі','Екадаші','Двадаші','Трайодаші','Чатурдаші'],
 en:['Pratipada','Dvitiya','Tritiya','Chaturthi','Panchami','Shashthi','Saptami','Ashtami','Navami','Dashami','Ekadashi','Dvadashi','Trayodashi','Chaturdashi']};
const tithi=(n:number,l:HoroLocale)=>n===15?(l==='uk'?'Пурніма, повня':'Purnima, Full Moon'):n===30?(l==='uk'?'Амавас’я, молодик':'Amavasya, New Moon'):
 TITHI[l][(n-1)%15]+(n<15?(l==='uk'?', Місяць росте':', waxing Moon'):(l==='uk'?', Місяць спадає':', waning Moon'));
const when=(iso:string,l:HoroLocale)=>shortDay(kyivParts(Date.parse(iso)).date,l)+(l==='uk'?' о ':' at ')+hm(iso);
const GLYPH=(g:Graha)=>g==='Rahu'?'☊':PLANET_GLYPH[g];
function badge(r:VedicReading,l:HoroLocale){
 const uk=l==='uk';
 if(r.chandrashtama)return uk?'Чандраштама':'Chandrashtama';
 return r.tone==='good'?(uk?'сприятливий день':'favourable day'):r.vedha?(uk?'добрий, але з перешкодою':'good, with an obstacle'):(uk?'спокійний день':'steady day');
}
function starLine(d:VedicDay,l:HoroLocale){
 const uk=l==='uk',c=d.starChanges[0];
 return (uk?'Місяць у '+LOC_UK[d.moonSign-1]+', накшатра ':'Moon in '+inSign(d.moonSign,l)+', nakshatra ')+
  (c?star(c.from,l)+(uk?' до '+hm(c.at)+', далі '+star(c.to,l):' until '+hm(c.at)+', then '+star(c.to,l)):star(d.star,l))+'. '+(uk?'Тітхі: ':'Tithi: ')+tithi(d.tithi,l)+'.';
}

const FAQ=(l:HoroLocale)=>l==='uk'?[
 {q:'Чому ведичний гороскоп читають за Місяцем?',a:'У Джйотіш Місяць, Чандра, означає розум і переживання. Тому щоденний прогноз ведуть від джанма-раші, тобто від знака, де Місяць стояв у мить народження. Знак Сонця для цього не підходить.'},
 {q:'Як дізнатися свій знак Місяця й накшатру?',a:'Уведіть дату народження в натальній карті. Знак зазвичай видно одразу, а для накшатри потрібні час і місто, бо Місяць проходить одну накшатру приблизно за добу.'},
 {q:'Що таке Чандраштама?',a:'Це близько двох з половиною днів щомісяця, коли Місяць іде восьмим домом від вашого раші. Традиція радить не починати великих справ, не підписувати важливого зопалу й більше відпочивати. На сторінці знака є точний час початку й кінця.'},
 {q:'Що таке Тара Бала?',a:'Сила зорі дня саме для вас. Рахують від накшатри народження до сьогоднішньої, дев’ятками. Сампат, Кшема, Садгака, Мітра й Парама-мітра підтримують, Віпат, Прат’ярі та Вадга просять обережності.'},
 {q:'Чим це відрізняється від персонального прогнозу?',a:'Тут ми знаємо лише ваш раші. Натальна карта додає лагну, доми й періоди даша, тому астролог бачить, коли саме транзит спрацює у вашому житті.'}
]:[
 {q:'Why is a Vedic horoscope read from the Moon?',a:'In Jyotish the Moon, Chandra, stands for the mind and inner experience. The daily forecast is therefore counted from Janma Rashi, the sign the Moon occupied at birth. The Sun sign is not used for it.'},
 {q:'How do I find my Moon sign and nakshatra?',a:'Enter your birth date in the birth chart. The sign is usually clear at once; the nakshatra needs time and city, because the Moon crosses one nakshatra in about a day.'},
 {q:'What is Chandrashtama?',a:'About two and a half days each month when the Moon crosses the eighth house from your Rashi. Tradition advises not to begin big things, not to sign in haste and to rest more. Each sign page shows the exact start and end.'},
 {q:'What is Tara Bala?',a:'The strength of the day’s star for you. It is counted from your birth nakshatra to today’s, in nines. Sampat, Kshema, Sadhaka, Mitra and Parama Mitra support you; Vipat, Pratyari and Vadha ask for care.'},
 {q:'How does this differ from a personal forecast?',a:'Here we know only your Rashi. A birth chart adds the lagna, houses and dasha periods, so an astrologer can see when a transit will act in your life.'}
];

export function VedicHub({locale,date}:{locale:HoroLocale;date:string}){
 const uk=locale==='uk',now=Date.now(),day=vedicNow(date,now),signs=vedicAll(date,now),faq=FAQ(locale);
 return <PortalShell locale={locale} active="horoscope" languagePath="horoscope/vedic">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:json({'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(f=>({'@type':'Question',name:f.q,acceptedAnswer:{'@type':'Answer',text:f.a}}))})}}/>
  <div className={base.wrap}>
   <header className={styles.hero}>
    <div className={styles.heroText}>
     <SystemSwitch locale={locale} system="vedic" hrefs={{western:hubPath(locale,'western'),vedic:hubPath(locale,'vedic')}}/>
     <h1>{(uk?'Ведичний гороскоп на сьогодні, ':'Vedic horoscope for today, ')+dayLabel(date,locale).replace(/ \d{4}$/,'')}</h1>
     <p className={styles.skyLine} data-testid="vedic-sky">{starLine(day,locale)}</p>
     <p className={v.cta}><Link className={styles.primary} href={'/'+locale+'/astrology/jyotish'}>{uk?'Дізнатися свій знак Місяця':'Find my Moon sign'}</Link></p>
    </div>
    <figure className={styles.heroWheel}><SkyWheel sky={{...daySky(date),lon:day.lon}} locale={locale}/><figcaption>{uk?'Сидеричний зодіак, Лахірі, опівдні за Києвом':'Sidereal zodiac, Lahiri, noon in Kyiv'}</figcaption></figure>
   </header>
   <MySignPanel system="vedic" locale={locale} compact/>
   <section aria-labelledby="vedic-signs"><h2 id="vedic-signs" className={styles.h2}>{uk?'День для вашого раші':'The day for your Rashi'}</h2>
    <ul className={styles.signs} data-testid="vedic-signs">{SIGNS.map(s=>{const r=signs[s.n-1];return <li key={s.slug} className={elClass(s)}>
     <Link href={signPath(locale,'vedic',s.slug)}><span className={styles.sg} aria-hidden="true">{glyph(s)}</span>
      <span className={styles.sn}><b>{uk?s.uk:s.en}</b><small>{rashiName(s,locale)}</small></span><strong>{r.head[locale]}</strong>
      <span className={styles.st}><i className={v.tone} data-tone={r.tone}>{badge(r,locale)}</i> {r.step[locale]}</span></Link></li>;})}</ul></section>
   <section aria-labelledby="vedic-star" className={v.star}><h2 id="vedic-star" className={styles.h2}>{uk?'Накшатра дня: ':'Nakshatra of the day: '}<StarLink n={day.star} locale={locale}/></h2>
    <p>{signs[0].starWork[locale]} {uk?'Божество: ':'Deity: '}{nakshatraByNumber(day.star)!.deity[locale]}. {uk?'Символ: ':'Symbol: '}{nakshatraByNumber(day.star)!.symbol[locale]}.</p>
    <p><Link className={base.link} href={'/'+locale+'/panchanga'}>{uk?'Панчанга дня →':'Panchanga of the day →'}</Link></p></section>
   <section className={base.yearStrip} aria-labelledby="year-strip"><h2 id="year-strip">{uk?'Ведичний гороскоп на '+HORO_YEAR+' рік':'Vedic horoscope for '+HORO_YEAR}</h2>
    <p>{uk?'Юпітер, Саде-саті, Раху й кожен місяць року для вашого раші.':'Jupiter, Sade Sati, Rahu and each month of the year for your Rashi.'}</p>
    <ul>{SIGNS.map(s=><li key={s.slug}><Link className={elClass(s)} href={signPath(locale,'vedic',s.slug,'year')}><span aria-hidden="true">{glyph(s)}</span>{uk?s.uk:s.en}</Link></li>)}</ul></section>
   <div className={base.tools}>
    <Link href={'/'+locale+'/astrology/jyotish'} className={base.tool}><b>{uk?'Натальна карта':'Birth chart'}</b><span>{uk?'Лагна, накшатра, 16 карт і періоди даша.':'Lagna, nakshatra, 16 charts and dasha periods.'}</span></Link>
    <Link href={'/'+locale+'/horoscope/compatibility'} className={base.tool}><b>{uk?'Сумісність: 36 гун':'Compatibility: 36 gunas'}</b><span>{uk?'Аштакута за двома датами народження.':'Ashtakoota from two birth dates.'}</span></Link>
    <Link href={'/'+locale+'/nakshatra'} className={base.tool}><b>{uk?'27 накшатр':'27 nakshatras'}</b><span>{uk?'Зоря вашого народження та її вдача.':'Your birth star and its nature.'}</span></Link>
   </div>
   <section className={base.faq} aria-labelledby="horo-faq"><h2 id="horo-faq">{uk?'Часті запитання':'FAQ'}</h2>{faq.map(f=><details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>
  </div>
 </PortalShell>;
}

function Taras({r,locale}:{r:VedicReading;locale:HoroLocale}){
 const uk=locale==='uk';
 return <section aria-labelledby="tara" data-testid="vedic-tara"><h2 id="tara" className={styles.h2}>{uk?'Ваша зоря: Тара Бала':'Your star: Tara Bala'}</h2>
  <p className={v.lead}>{uk?'У вашому раші три накшатри. Знайдіть ту, під якою народилися, і прочитайте свій рядок.':'Your Rashi holds three nakshatras. Find the one you were born under and read your line.'}</p>
  <ul className={v.taras}>{r.taras.map(t=><li key={t.birth} data-tone={TARA[t.tara].tone}><b><StarLink n={t.birth} locale={locale}/></b>
   <p><strong>{TARA[t.tara].name[locale]}</strong>: {TARA[t.tara].text[locale]}.{t.next&&<small>{uk?'З '+hm(t.next.at)+' — ':'From '+hm(t.next.at)+': '}{TARA[t.next.tara].name[locale]}, {TARA[t.next.tara].text[locale]}.</small>}</p></li>)}</ul>
  <p className={styles.tz}><Link className={base.link} href={'/'+locale+'/astrology/jyotish'}>{uk?'Не знаєте своєї накшатри? Порахуйте за часом і містом народження →':'Don’t know your nakshatra? Calculate it from birth time and city →'}</Link></p></section>;
}
function Days({list,locale,today,full}:{list:VedicReading[];locale:HoroLocale;today:string;full:boolean}){
 const uk=locale==='uk';
 return <ol className={styles.days}>{list.map(d=>{const now=d.date===today,t=(x:string)=>now?x:onDay(x,locale);return <li key={d.date}><time dateTime={d.date}><b>{now?(uk?'Сьогодні':'Today'):cap(weekdayLabel(d.date,locale,'long'))}</b>{shortDay(d.date,locale)}</time>
  <div><h3>{t(d.head[locale])}</h3><i className={v.tone} data-tone={d.tone}>{badge(d,locale)}</i><p>{t(full?d.text[locale]:d.step[locale])}</p>{full&&<small>{starLine(vedicDay(d.date),locale)}</small>}</div></li>;})}</ol>;
}
function Good({sign,start,count,locale}:{sign:number;start:string;count:number;locale:HoroLocale}){
 const uk=locale==='uk',g=goodDays(sign,start,count),none=uk?'цього разу немає':'none this time';
 const rows:[string,string[]][]=uk?[['Кохання, дружба, прикраси',g.love],['Довгі починання, дім',g.lasting],['Торгівля, навчання, папери',g.trade]]:[['Love, friendship, beauty',g.love],['Lasting beginnings, home',g.lasting],['Trade, study, paperwork',g.trade]];
 return <section aria-labelledby="muhurta"><h2 id="muhurta" className={styles.h2}>{uk?'Коли що починати':'When to begin what'}</h2>
  <dl className={v.good}>{rows.map(([k,d])=><div key={k}><dt>{k}</dt><dd>{d.length?dayList(d,locale):none}</dd></div>)}</dl>
  <p className={styles.tz}>{uk?'Беремо дні, коли Місяць прихильний до вашого раші, а накшатра підходить до справи. Рікта-тітхі й молодик пропускаємо.':'Days when the Moon favours your Rashi and the nakshatra suits the task. Rikta tithis and the New Moon are left out.'}</p></section>;
}

export function VedicSign({locale,sign,period,today}:{locale:HoroLocale;sign:SignInfo;period:'today'|'tomorrow'|'week'|'month';today:string}){
 const uk=locale==='uk',name=uk?sign.uk:sign.en,date=period==='tomorrow'?addDays(today,1):today;
 const now=Date.now(),live=period==='tomorrow'?undefined:now;
 const r=vedicReading(sign.n,date,live),day=live===undefined?vedicDay(date):vedicNow(date,live),single=period==='today'||period==='tomorrow';
 const chandra=nextChandrashtama(sign.n,date,live),active=r.chandrashtama;
 const title=pageTitle(locale,'vedic',sign,period,today),path=signPath(locale,'vedic',sign.slug,period),origin=publicSiteOrigin();
 const guide=MOON_SIGN_GUIDES.find(g=>g.slug===sign.slug);
 const week=Array.from({length:7},(_,i)=>vedicReading(sign.n,addDays(today,i),i?undefined:now));
 const span=monthSpan(today),month=period==='month'?Array.from({length:span.days},(_,i)=>vedicReading(sign.n,addDays(span.start,i))):[];
 const crumbs=publicIndexingEnabled()&&origin?json({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Galaxiora',item:origin+'/'+locale},{'@type':'ListItem',position:2,name:uk?'Ведичні гороскопи':'Vedic horoscopes',item:origin+hubPath(locale,'vedic')},{'@type':'ListItem',position:3,name,item:origin+signPath(locale,'vedic',sign.slug)}]}):null;
 const copy=(s:string)=>dayCopy(s,period==='tomorrow',locale);
 const blocker=(g:Graha|'Moon')=>GRAHA_NAME[g][locale];
 const lead=(new Date(span.start+'T12:00:00Z').getUTCDay()+6)%7;
 return <PortalShell locale={locale} active="horoscope" languagePath={path.slice(locale.length+2)}>
  {crumbs&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:crumbs}}/>}
  <div className={base.wrap+' '+elClass(sign)}>
   <nav className={base.crumbs} aria-label={uk?'Хлібні крихти':'Breadcrumbs'}><Link href={hubPath(locale,'vedic')}>{uk?'Ведичні гороскопи':'Vedic horoscopes'}</Link> / {name}</nav>
   <nav className={base.tabs} aria-label={uk?'Період прогнозу':'Forecast period'}>{nav.map(([p,u,e])=><Link key={p} className={base.tab} href={signPath(locale,'vedic',sign.slug,p)} aria-current={p===period?'page':undefined}>{uk?u:e}</Link>)}</nav>
   <header className={styles.signHero}>
    <div><h1>{title}</h1>
     {single?<><p className={styles.bigHead} data-testid="day-head">{copy(r.head[locale])}</p>
      <p className={styles.bigText}>{!r.chandrashtama&&<><i className={v.tone} data-tone={r.tone}>{badge(r,locale)}</i> </>}{copy(r.text[locale])}{r.vedha&&' '+(uk?blocker(r.vedha)+' стоїть у точці ведги й затримує цей вплив, тож закладіть більше часу.':blocker(r.vedha)+' stands at the Vedha point and delays this influence, so allow more time.')}</p>
      <p className={styles.step}><b>{period==='tomorrow'?(uk?'Порада на завтра':'Advice for tomorrow'):(uk?'Порада дня':'Advice of the day')}</b>{copy(r.step[locale])}</p></>
      :<p className={styles.bigText}>{period==='week'?(uk?'Тиждень Чандри: якими домами від вашого раші йде Місяць і що з цим робити.':'Chandra’s week: which houses from your Rashi the Moon crosses, and what to do with it.'):(uk?'Місяць за Чандрою: сприятливі дні, Чандраштама й довгі транзити для вашого раші.':'The month by Chandra: favourable days, Chandrashtama and the longer transits for your Rashi.')}</p>}
     <div className={styles.signMeta}><MySignButton system="vedic" slug={sign.slug} locale={locale}/><span>{rashiName(sign,locale)} · {uk?'Місяць у ':'Moon in '}{inSign(sign.n,locale)} · {uk?'управитель: ':'ruler: '}{sign.ruler[locale]}</span></div>
    </div>
    <figure className={styles.heroWheel}><SkyWheel sky={{...daySky(date),lon:day.lon}} locale={locale} sign={sign.n}/><figcaption>{starLine(day,locale)}</figcaption></figure>
   </header>
   <div className={base.cols}><div className={base.main}>
    <aside className={v.chandra} data-active={active?'1':'0'} data-testid="chandrashtama"><b>{active?(uk?'Чандраштама':'Chandrashtama'):(uk?'Наступна Чандраштама':'Next Chandrashtama')}</b>
     <span>{uk?'з '+when(chandra.from,'uk')+' до '+when(chandra.to,'uk'):when(chandra.from,'en')+' to '+when(chandra.to,'en')}</span></aside>
    {single&&<Taras r={r} locale={locale}/>}
    {single&&(day.rashiChange||day.starChanges.length>0)&&<section aria-labelledby="hours" data-testid="sign-hours"><h2 id="hours" className={styles.h2}>{uk?'Що змінюється за годинами':'What changes by the hour'}</h2>
     <ol className={styles.hours}>{[...(day.rashiChange?[{...day.rashiChange,rashi:true}]:[]),...day.starChanges.map(c=>({...c,rashi:false}))].sort((a,b)=>a.at.localeCompare(b.at)).map(c=>{
      const next=((c.to-sign.n+12)%12)+1;return <li key={c.at+c.rashi} data-q="shift"><time dateTime={c.at}>{hm(c.at)}</time><span className={styles.dot} aria-hidden="true">{'☽︎'}</span><div>
       <h3>{c.rashi?(uk?'Місяць переходить у '+next+'-й дім від вашого раші':'The Moon moves to house '+next+' from your Rashi'):(uk?'Починається накшатра ':'Nakshatra begins: ')+star(c.to,locale)}</h3>
       <p>{c.rashi?copy(vedicReading(sign.n,date,Date.parse(c.at)+3600000).head[locale]).replace(/[.:]?$/,'.'):nakshatraByNumber(c.to)!.deity[locale].replace(/^./,x=>x.toUpperCase())+'. '+(uk?'Символ: ':'Symbol: ')+nakshatraByNumber(c.to)!.symbol[locale]+'.'}</p></div></li>;})}</ol>
     <p className={styles.tz}>{uk?'Час київський.':'Kyiv time.'}</p></section>}
    {period==='week'&&<section aria-labelledby="week-list" data-testid="sign-next-week"><h2 id="week-list" className={styles.h2}>{uk?'Сім днів':'Seven days'}</h2><Days list={week} locale={locale} today={today} full/></section>}
    {period==='month'&&<section aria-labelledby="month-cal" data-testid="vedic-month"><h2 id="month-cal" className={styles.h2}>{uk?'Календар місяця':'Calendar of the month'}</h2>
     <div className={base.cal}>{Array.from({length:7},(_,i)=><div key={i} className={base.calHead}>{weekdayLabel(addDays('2026-11-16',i),locale)}</div>)}
      {Array.from({length:lead},(_,i)=><div key={'e'+i} className={base.cell+' '+base.cellEmpty}/>)}
      {month.map(d=><div key={d.date} className={base.cell} data-r={d.tone==='good'?'5':d.tone==='careful'?'1':'3'} data-c={d.chandrashtama?'1':'0'} data-today={d.date===today?'1':'0'}><b>{Number(d.date.slice(8))}</b><span className={base.srOnly}>{badge(d,locale)}</span><span className={base.marks}>{star(vedicDay(d.date).star,locale)}</span></div>)}</div>
     <p className={base.legend}><span><i style={{background:'rgba(143,211,184,.45)'}}/>{uk?'сприятливий день':'favourable day'}</span><span><i style={{background:'rgba(240,160,143,.45)'}}/>{uk?'Чандраштама':'Chandrashtama'}</span><span>{uk?'під датою — накшатра дня':'the nakshatra is under the date'}</span></p></section>}
    {(period==='week'||period==='month')&&<Good sign={sign.n} start={today} count={period==='week'?7:Math.max(1,span.days-Number(today.slice(8))+1)} locale={locale}/>}
    <section aria-labelledby="gochara" data-testid="vedic-gochara"><h2 id="gochara" className={styles.h2}>{uk?'Гочара: довгі транзити від вашого Місяця':'Gochara: longer transits from your Moon'}</h2>
     <ul className={styles.longer}>{r.gochara.map(g=><li key={g.graha}><span className={styles.dot} aria-hidden="true">{GLYPH(g.graha)+'︎'}</span><div>
      <h3>{GRAHA_NAME[g.graha][locale]} ({GRAHA_SANSKRIT[g.graha][locale]}) {uk?'у '+g.house+'-му домі':'in house '+g.house}<small>{(uk?'до ':'until ')+until(g.until,date,locale)}{g.retrograde?(uk?' · вакрі, зворотний рух':' · vakri, retrograde'):''}</small></h3>
      <p>{g.text[locale]}{g.good&&g.vedha&&' '+(uk?'Зараз цей добрий вплив стримує ведга: '+blocker(g.vedha)+'.':'This good influence is now held back by Vedha: '+blocker(g.vedha)+'.')}</p></div></li>)}</ul></section>
    <ShareRow locale={locale} text={name+': '+(single?copy(r.head[locale]):title)} path={path}/>
    {single&&<section aria-labelledby="next-days" data-testid="sign-next-week"><h2 id="next-days" className={styles.h2}>{uk?'Найближчі сім днів':'The next seven days'}</h2><Days list={week} locale={locale} today={today} full={false}/></section>}
    {guide&&<section className={base.panel} style={{marginTop:32}}><h2>{uk?'Місяць у '+inSign(sign.n,'uk'):'Moon in '+sign.en}</h2><p>{uk?'Коли Чандра при народженні стоїть у знаку '+sign.gen+', на перший план виходять '+guide.themesUk+'. Знак '+guide.modalityUk+', управитель — '+guide.lordUk+'.':'With Chandra in '+sign.en+' at birth, the focus falls on '+guide.themesEn+'. A '+guide.modalityEn+' sign ruled by '+guide.lordEn+'.'}</p></section>}
   </div>
   <aside className={base.side} aria-label={uk?'Додатково':'More'}>
    <section className={base.panel}><h2>{uk?'Прогноз за вашою картою':'A forecast from your chart'}</h2><p>{uk?'Раші показує погоду, а натальна карта — ваш власний шлях: лагну, доми та періоди даша.':'The Rashi shows the weather; a birth chart shows your own road: lagna, houses and dasha periods.'}</p>
     <Link className={base.link} href={'/'+locale+'/astrology/jyotish'}>{uk?'Побудувати натальну карту →':'Build a birth chart →'}</Link></section>
    <section className={base.panel}><h2>{uk?'А в західній системі?':'And in Western astrology?'}</h2><p>{uk?'Там знак беруть за Сонцем, і він може бути іншим.':'There the sign comes from the Sun and may differ.'}</p>
     <Link className={base.link} href={signPath(locale,'western',sign.slug,period)}>{uk?'Західний гороскоп '+sign.gen:'Western '+sign.en+' horoscope'}</Link><br/><Link className={base.link} href={'/'+locale+'/astrology/moon-sign-vs-sun-sign'}>{uk?'Місяць чи Сонце: у чому різниця':'Moon or Sun: the difference'}</Link></section>
    <section className={base.panel}><h2>{uk?'Інші раші':'Other Rashis'}</h2><nav className={base.signLinks} aria-label={uk?'Інші знаки':'Other signs'}>{SIGNS.map(s=><Link key={s.slug} href={signPath(locale,'vedic',s.slug,period)} className={elClass(s)} aria-current={s.slug===sign.slug?'page':undefined}><span aria-hidden="true">{glyph(s)}</span>{uk?s.uk:s.en}</Link>)}</nav></section>
   </aside></div>
  </div>
 </PortalShell>;
}
