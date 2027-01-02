/** News front page and topic pages (server-rendered), laid out like a magazine: one big
 * story, the freshest ones beside it, horoscopes, what the sky brings, then topics.
 * Everything here is our own: sky events, reports, articles. */
import Link from 'next/link';
import PortalShell from '../PortalShell';
import CoverArt,{CoverCredit} from './CoverArt';
import NewsTabs from './NewsTabs';
import DayCard from './DayCard';
export {NewsTabs};
import styles from './News.module.css';
import hub from './NewsHub.module.css';
import {TOPIC_COPY,fetchNewsFeed,NEWS_TOPICS,fetchPanchangaToday,fetchPopular,fetchSkyEvents,formatKyiv,isOwn,kyivDate,ownStoryLinks,topicPath,
 kyivTime,newsTitle,newsFeedDate,storyPath,type NewsItem,type NewsLocale,type NewsTopic,type SkyEvent} from '../../../lib/news-public';
import {composeSkyArticle,skyEventLabel} from '../../../lib/news-sky';
import {eventForSigns} from '../../../lib/event-signs';
import {plainEvent} from '../../../lib/event-plain';
import {cover,eventCover,reportCover,storyCover,type Cover} from '../../../lib/news-cover';
import {SIGNS,glyph} from '../../../lib/horoscope-signs';
import {cardOfDay,todayNotes,type TodayNote} from '../../../lib/today-notes';
import {autoPath,fetchAutoIndex,inLocale,timely,type AutoRow} from '../../../lib/auto-news';
import {TAROT_DECK_BACK,tarotDeckArt} from '../../../lib/tarot-art';
import {nakshatraLabel,tithiLabel,varaLabel} from '../../../lib/panchanga-city-day';

const SIGN_UK=['Овні','Тельці','Близнюках','Раку','Леві','Діві','Терезах','Скорпіоні','Стрільці','Козерозі','Водолії','Рибах'];
const SIGN_EN=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const DAY=86400000,SKY_TOPICS:readonly NewsTopic[]=['astrology','jyotish','astronomy'];
const sameEvent=(i:NewsItem,e:SkyEvent)=>Boolean(i.event)&&i.event!.kind===e.kind&&i.event!.body===e.body&&Math.abs(Date.parse(i.event!.atUtc)-Date.parse(e.atUtc))<120000;
const LEAD_WEIGHT:Record<string,number>={'solar-eclipse':6,'lunar-eclipse':6,retrograde_station:4,direct_station:4,new_moon:3,full_moon:3,sidereal_ingress:3};
/** The event worth opening the page with: soon or just past, the weightier first. */
export function leadEvent(events:readonly SkyEvent[],now:number){
 return events.filter(e=>!(e.kind==='sidereal_ingress'&&e.body==='Moon')&&LEAD_WEIGHT[e.kind]&&eventForSigns(e)&&composeSkyArticle(e)).map(e=>{
  const days=(Date.parse(e.atUtc)-now)/DAY;
  return {e,days,score:Math.abs(days)*(days<0?1.5:1)-LEAD_WEIGHT[e.kind]};
 }).filter(x=>x.days>-1.5).sort((a,b)=>a.score-b.score)[0]?.e??null;
}
const plural=(n:number)=>n%10===1&&n%100!==11?'день':[2,3,4].includes(n%10)&&![12,13,14].includes(n%100)?'дні':'днів';
export function countdown(iso:string,now:number,locale:NewsLocale){
 const n=Math.round((Date.parse(kyivDate(new Date(iso))+'T00:00:00Z')-Date.parse(kyivDate(new Date(now))+'T00:00:00Z'))/DAY),uk=locale==='uk';
 if(n<0)return uk?'щойно відбулося':'just happened';
 return n===0?(uk?'сьогодні':'today'):n===1?(uk?'завтра':'tomorrow'):uk?'через '+n+' '+plural(n):'in '+n+' days';
}
/** Everything a card on this page needs, whatever the story is made from. */
export type Story={key:string;href:string;topic:NewsTopic;kicker:string;title:string;text:string;at:number;when?:number;date:string;cover:Cover;id?:string};
const short=(iso:string,locale:NewsLocale)=>formatKyiv(iso,locale,{day:'numeric',month:'long'});
export function ownStory(i:NewsItem,locale:NewsLocale):Story|null{
 const uk=locale==='uk',base={key:i.id,id:i.id,href:storyPath(i,locale),topic:i.topic,at:Date.parse(newsFeedDate(i))};
 if(i.rubric){
  const week=i.rubric.kind==='week',title=newsTitle(i,locale);if(!title)return null;
  const name=title.replace(/^Тиждень у небі: |^The week in the sky: /,'').replace(/:.*$/,'');
  return {...base,kicker:week?(uk?'Тиждень у небі':'Week in the sky'):(uk?'Небо місяця':'Sky this month'),title:week?(uk?'Астропрогноз на '+name:'The week ahead: '+name):(uk?name+': головні дні місяця':name+': the key days'),
   text:uk?'Дати, години й короткі пояснення: коли планувати, а коли перечекати.':'Dates, hours and short notes: when to plan and when to wait.',date:short(newsFeedDate(i),locale),cover:reportCover(i.rubric.kind,i.rubric.key)};
 }
 const plain=i.event?plainEvent(i.event):null;
 return i.event&&plain&&composeSkyArticle(i.event)?{...base,when:Date.parse(i.event.atUtc),kicker:short(i.event.atUtc,locale)+(uk?' о ':' at ')+kyivTime(i.event.atUtc),title:plain.title[locale],text:plain.text[locale],date:short(newsFeedDate(i),locale),cover:cover(eventCover(i.event))}:null;
}
/** An event whose article is not published yet still leads the page and opens the sky calendar. */
const eventCard=(e:SkyEvent,locale:NewsLocale):Story|undefined=>{const p=plainEvent(e);return p?{key:'event',href:'/'+locale+'/panchanga?date='+kyivDate(new Date(e.atUtc)),topic:'astrology',kicker:short(e.atUtc,locale),title:p.title[locale],text:p.text[locale],at:Date.parse(e.atUtc),date:short(e.atUtc,locale),cover:cover(eventCover(e))}:undefined;};
export const autoStory=(r:AutoRow,locale:NewsLocale,used:Set<string>):Story=>({key:r.id,href:autoPath(r,locale),topic:r.topic,kicker:locale==='uk'?TOPIC_COPY[r.topic].uk:TOPIC_COPY[r.topic].en,title:r[locale].title,text:r[locale].lead,
 at:Date.parse(r.publishedAt),date:short(r.publishedAt,locale),cover:storyCover({id:r.id,topic:r.topic,titleEn:r.en.title,cover:r.cover},used)});
const mark=(s:Story)=>s.id?{'data-story-id':s.id,'data-published':new Date(s.at).toISOString()}:{};
function Card({s,size='md',eager}:{s:Story;size?:'lg'|'md'|'sm';eager?:boolean}){
 return <article className={hub.card+' '+hub[size]} {...mark(s)}><CoverArt cover={s.cover} large={size==='lg'} eager={eager}/>
  <div><small style={{color:TOPIC_COPY[s.topic].color}}>{s.kicker}</small><h3><Link href={s.href} prefetch={false}>{s.title}</Link></h3>{size!=='sm'&&<p>{s.text}</p>}</div></article>;
}
/** Twelve doors into the horoscope: the page readers of this subject look for first. */
function Signs({locale}:{locale:NewsLocale}){
 const uk=locale==='uk';
 return <section className={hub.zodiac} aria-labelledby="news-signs" data-testid="news-signs"><h2 id="news-signs" className={hub.h2}>{uk?'Гороскоп на сьогодні':'Today’s horoscope'}</h2>
  <ul>{SIGNS.map(x=><li key={x.slug}><Link href={'/'+locale+'/horoscope/'+x.slug} prefetch={false}><i aria-hidden="true">{glyph(x)}</i><b>{uk?x.uk:x.en}</b></Link></li>)}</ul></section>;
}
const comingEvents=(events:SkyEvent[],now:number)=>events.filter(e=>Date.parse(e.atUtc)>now&&plainEvent(e)).slice(0,4);
function Coming({events,own,locale,now}:{events:SkyEvent[];own:NewsItem[];locale:NewsLocale;now:number}){
 const uk=locale==='uk',list=events;
 if(!list.length)return null;
 return <section aria-labelledby="news-coming" data-testid="news-coming"><h2 id="news-coming" className={hub.h2}>{uk?'Що скоро зміниться':'What changes soon'}</h2>
  <ol className={hub.coming}>{list.map(e=>{const p=plainEvent(e)!,story=own.find(i=>sameEvent(i,e));return <li key={e.kind+(e.body||'')+e.atUtc}>
   <CoverArt cover={cover(eventCover(e))}/><div><time dateTime={e.atUtc}>{countdown(e.atUtc,now,locale)+' · '+short(e.atUtc,locale)}</time>
   <h3>{story?<Link href={storyPath(story,locale)} prefetch={false}>{p.title[locale]}</Link>:p.title[locale]}</h3><p>{p.text[locale]}</p></div></li>;})}</ol></section>;
}
function Note({note,locale}:{note:TodayNote;locale:NewsLocale}){
 return <li className={hub.note}><small style={{color:TOPIC_COPY[note.topic].color}}>{note.kicker[locale]}</small><h3>{note.title[locale]}</h3><p>{note.text[locale]}</p>
  <Link href={'/'+locale+'/'+note.href}>{note.link[locale]}</Link></li>;
}
function Calendar({events,own,locale,now}:{events:SkyEvent[];own:NewsItem[];locale:NewsLocale;now:number}){
 const uk=locale==='uk',list=events.filter(e=>Date.parse(e.atUtc)>now-DAY/2).slice(0,9);
 if(!list.length)return null;
 return <section aria-labelledby="news-calendar"><h2 id="news-calendar" className={hub.h2}>{uk?'Що попереду':'What is ahead'}</h2>
  <ol className={hub.calendar}>{list.map(e=>{const story=own.find(i=>sameEvent(i,e)),label=skyEventLabel(e)[locale];return <li key={e.kind+(e.body||'')+e.atUtc}>
   <time dateTime={e.atUtc}><b>{formatKyiv(e.atUtc,locale,{day:'numeric',month:'short'})}</b>{kyivTime(e.atUtc)}</time>
   <div>{story?<Link href={storyPath(story,locale)}>{label}</Link>:<span>{label}</span>}<small>{countdown(e.atUtc,now,locale)}</small></div></li>;})}</ol>
  <Link className={hub.more} href={'/'+locale+'/panchanga'}>{uk?'Календар Панчанги':'Panchanga calendar'}</Link></section>;
}
export function SkyStrip({events,own,locale,now}:{events:SkyEvent[];own:NewsItem[];locale:NewsLocale;now:number}){
 const list=events.filter(e=>Date.parse(e.atUtc)>now-12*3600000).slice(0,10);
 if(!list.length)return null;
 const today=kyivDate(new Date(now));
 return <section className={styles.sky} aria-labelledby="news-sky">
  <div className={styles.sectionHead}><h2 id="news-sky">{locale==='uk'?'Небо найближчих днів':'The sky in the days ahead'}</h2>
   <Link href={'/'+locale+'/panchanga'}>{locale==='uk'?'Календар Панчанги':'Panchanga calendar'}</Link></div>
  <ol className={styles.skyList}>{list.map(e=>{
   const story=own.find(i=>i.event&&i.event.kind===e.kind&&Math.abs(Date.parse(i.event.atUtc)-Date.parse(e.atUtc))<120000);
   const label=skyEventLabel(e)[locale],isToday=kyivDate(new Date(e.atUtc))===today;
   const when=(isToday?(locale==='uk'?'Сьогодні':'Today'):formatKyiv(e.atUtc,locale,{weekday:'short',day:'numeric',month:'short'}))+' · '+kyivTime(e.atUtc);
   return <li key={e.kind+e.atUtc} className={styles.skyItem+(isToday?' '+styles.skyNow:'')}>
    <time dateTime={e.atUtc}>{when}</time>
    {story?<Link href={storyPath(story,locale)}>{label}</Link>:
     <Link href={'/'+locale+'/panchanga?date='+kyivDate(new Date(e.atUtc))}>{label}</Link>}
   </li>;})}</ol>
 </section>;
}

export async function TodayPanel({locale}:{locale:NewsLocale}){
 const day=await fetchPanchangaToday(kyivDate());
 if(!day?.sunrise)return null;
 const s=day.sunrise;
 let tithi='',nak='',vara='';
 try{tithi=tithiLabel(s.tithi as never,locale);nak=nakshatraLabel(s.nakshatra as never,locale);vara=varaLabel(s.vara as never,locale);}catch{return null;}
 const moonChange=day.changes?.find(c=>c.kind==='moonSign');
 return <section className={styles.panel+' '+styles.panelGold} aria-labelledby="news-today">
  <h2 id="news-today">{locale==='uk'?'Сьогодні в Києві':'Today in Kyiv'}</h2>
  <dl className={styles.dl}>
   <dt>{locale==='uk'?'Тітхі':'Tithi'}</dt><dd>{tithi}</dd>
   <dt>{locale==='uk'?'Накшатра':'Nakshatra'}</dt><dd>{nak}</dd>
   <dt>{locale==='uk'?'Місяць':'Moon'}</dt><dd>{(locale==='uk'?'у '+SIGN_UK[s.moonSign-1]:'in '+SIGN_EN[s.moonSign-1])+(moonChange?' · '+kyivTime(moonChange.atUtc)+' →':'')}</dd>
   <dt>{locale==='uk'?'День':'Day'}</dt><dd>{vara}</dd>
  </dl>
  <Link className={styles.panelLink} href={'/'+locale+'/panchanga'}>{locale==='uk'?'Відкрити календар Панчанги':'Open the Panchanga calendar'}</Link>
  <br/><Link className={styles.panelLink} href={'/'+locale+'/panchanga/kyiv'}>{locale==='uk'?'Панчанга дня для Києва':'Panchanga for Kyiv today'}</Link>
  <br/><Link className={styles.panelLink} href={'/'+locale+'/horoscope'}>{locale==='uk'?'Гороскоп на сьогодні за знаком Місяця':'Today’s Moon-sign horoscope'}</Link>
 </section>;
}

export default async function NewsPortal({locale,topic}:{locale:NewsLocale;topic?:NewsTopic}){
 const now=Date.now(),today=kyivDate(new Date(now)),uk=locale==='uk',sky=!topic||SKY_TOPICS.includes(topic);
 const [every,own,all,popular]=await Promise.all([fetchAutoIndex(),fetchNewsFeed({locale,scope:'own',limit:48,sort:'latest'}),sky?fetchSkyEvents(kyivDate(new Date(now-2*DAY)),30):Promise.resolve([] as SkyEvent[]),topic?Promise.resolve([] as NewsItem[]):fetchPopular(locale)]);
 const autos=inLocale(every,locale);
 const events=all.filter(e=>!(e.kind==='sidereal_ingress'&&e.body==='Moon')),items=own.items.filter(isOwn),used=new Set<string>();
 // The front page is for news; columns without a date wait on their topic pages.
 const rows=topic?autos:autos.filter(timely);
 // On the front page topics take turns: the newest of each, then the second newest of each.
 const turn=(r:AutoRow)=>rows.filter(x=>x.topic===r.topic).indexOf(r),picked=topic?rows.filter(r=>r.topic===topic).slice(0,24):rows.slice(0,64).map((r,i)=>({r,i,n:turn(r)})).sort((x,y)=>x.n-y.n||x.i-y.i).map(x=>x.r);
 const fresh=picked.map(r=>autoStory(r,locale,used));
 const sky0=items.filter(i=>!topic||i.topic===topic).map(i=>ownStory(i,locale)).filter((s):s is Story=>!!s);
 // The nearest weighty event leads until a fresh report of the day is there.
 const event=sky?leadEvent(events,now):null,eventItem=event&&items.find(i=>sameEvent(i,event)),eventStory=eventItem?sky0.find(s=>s.key===eventItem.id):event?eventCard(event,locale):undefined;
 const report=rows.find(r=>r.kind==='news'&&(!topic||r.topic===topic)&&now-Date.parse(r.publishedAt)<DAY),hot=report&&fresh.find(s=>s.key===report.id);
 const coming=topic?[]:comingEvents(hot||!eventStory?events:events.filter(e=>e!==event),now);
 const pool=[...(hot?[hot]:[]),...(eventStory?[eventStory]:[])],seen=new Set(pool.map(s=>s.key));
 // Articles and sky stories alternate, so the page never opens with six Moons in a row.
 const a=fresh.filter(s=>!seen.has(s.key)),young=(fresh.length>=8?4:14)*DAY,b=sky0.filter(s=>{const i=items.find(x=>x.id===s.key)!;return !seen.has(s.key)&&(topic||!i.event||(now-Date.parse(i.event.atUtc)<young&&!coming.some(e=>sameEvent(i,e))));}).sort((x,y)=>Math.abs((x.when??x.at)-now)-Math.abs((y.when??y.at)-now));
 for(let i=0;i<Math.max(a.length,b.length);i++){if(a[i])pool.push(a[i]);if(b[i])pool.push(b[i]);}
 const [lead,...rest]=pool,side=rest.slice(0,topic?0:5),row=rest.slice(side.length,side.length+(topic?12:9)),grid=row.length>3?row.slice(0,row.length-row.length%3):row,shown=new Set([lead,...side,...grid].filter(Boolean).map(s=>s.key));
 const shelves=topic?[]:NEWS_TOPICS.map(t=>({t,list:pool.filter(s=>s.topic===t&&!shown.has(s.key)).slice(0,4)})).filter(x=>x.list.length>=4);
 const read=popular.filter(isOwn).map(i=>ownStory(i,locale)).filter((s):s is Story=>!!s).slice(0,5);
 const allNotes=todayNotes(today,now),notes=topic?allNotes.filter(n=>n.topic===topic):allNotes.filter(n=>['astrology','jyotish','yoga','self-development'].includes(n.topic));
 const card=cardOfDay(today),face=tarotDeckArt(card.id),meaning=card[locale];
 const copy=topic?TOPIC_COPY[topic]:null,archive=topic?[]:ownStoryLinks(items,locale,now);
 const date=formatKyiv(new Date(now).toISOString(),locale,{weekday:'long',day:'numeric',month:'long'});
 const tarot=(!topic||topic==='tarot')&&face?<DayCard locale={locale} card={{date:today,name:card.name[locale],keys:meaning.k.join(', '),text:meaning.u+' '+meaning.a,href:'/'+locale+'/tarot/cards/'+card.slug,src:face.src,srcSet:face.srcSet,back:TAROT_DECK_BACK}}/>:null;
 const daily=<section aria-labelledby="news-today-notes" data-testid="today-notes"><h2 id="news-today-notes" className={hub.h2}>{uk?'Ваш день':'Your day'}</h2>
  <div className={topic?hub.single:hub.today}>{tarot}{notes.length>0&&<ul className={hub.notes}>{notes.map(n=><Note key={n.topic} note={n} locale={locale}/>)}</ul>}</div></section>;
 return <PortalShell locale={locale} active="news" languagePath={topic?'news/'+topic:'news'}>
  <div className={styles.wrap}>
   <header className={hub.head}>
    {topic&&<nav className={styles.crumbs} aria-label={uk?'Хлібні крихти':'Breadcrumbs'}><Link href={'/'+locale+'/news'}>{uk?'Новини':'News'}</Link></nav>}
    <h1>{copy?(uk?copy.uk:copy.en):(uk?'Новини астрології та неба':'Astrology and sky news')}</h1>
    <p>{topic?(uk?copy!.leadUk:copy!.leadEn):date.charAt(0).toUpperCase()+date.slice(1)}</p>
   </header>
   <NewsTabs locale={locale} active={topic||'all'}/>
   {lead&&<section className={side.length?hub.front:hub.solo} aria-label={uk?'Головне':'Top stories'} data-testid="news-lead"><Card s={lead} size="lg" eager/>{side.length>0&&<div className={hub.side}>{side.map(s=><Card key={s.key} s={s} size="sm"/>)}</div>}</section>}
   {!topic&&<Signs locale={locale}/>}
   {topic&&!lead&&daily}
   {!topic&&<Coming events={coming} own={items} locale={locale} now={now}/>}
   {grid.length>0&&<section aria-labelledby="news-latest" data-testid="news-latest"><h2 id="news-latest" className={hub.h2}>{topic?(uk?'Останні статті':'Latest articles'):(uk?'Свіже':'Latest')}</h2><div className={hub.grid}>{grid.map(s=><Card key={s.key} s={s}/>)}</div></section>}
   {(!topic||lead)&&daily}
   {read.length>=3&&<section aria-labelledby="news-popular"><h2 id="news-popular" className={hub.h2}>{uk?'Найчитаніше за тиждень':'Most read this week'}</h2><ol className={hub.popular}>{read.map(s=><li key={s.key}><Link href={s.href} prefetch={false}>{s.title}</Link></li>)}</ol></section>}
   {shelves.map(({t,list})=><section key={t} aria-labelledby={'shelf-'+t}><div className={hub.shelfHead}><h2 id={'shelf-'+t} className={hub.h2}>{uk?TOPIC_COPY[t].uk:TOPIC_COPY[t].en}</h2><Link href={topicPath(t,locale)}>{uk?'Усі статті':'All articles'}</Link></div><div className={hub.shelf}>{list.map(s=><Card key={s.key} s={s} size="md"/>)}</div></section>)}
   {topic&&sky&&<Calendar events={events} own={items} locale={locale} now={now}/>}
   {archive.length>0&&<details className={hub.archive}><summary>{uk?'Усі події та огляди':'All events and reports'}</summary>
    <ul>{archive.map(({href,title})=><li key={href}><Link href={href} prefetch={false}>{title}</Link></li>)}</ul></details>}
   <CoverCredit locale={locale}/>
  </div>
 </PortalShell>;
}
