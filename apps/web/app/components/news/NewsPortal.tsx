/** GalaxiNews front page and topic pages (server-rendered). Everything here is our
 * own: calculated sky events, daily rubrics, reports and our articles. No headlines
 * from other publishers. The question the page answers: what is in the sky now
 * and what does it mean for me. */
import Link from 'next/link';
import PortalShell from '../PortalShell';
import NewsArt from './NewsArt';
import {OwnThumb} from './NewsRow';
import NewsTabs from './NewsTabs';
import SignLens from './SignLens';
import DayCard from './DayCard';
export {NewsTabs};
import styles from './News.module.css';
import hub from './NewsHub.module.css';
import {TOPIC_COPY,fetchNewsFeed,fetchPanchangaToday,fetchSkyEvents,formatKyiv,isOwn,kyivDate,ownStoryLinks,
 kyivTime,newsTitle,newsFeedDate,storyPath,type NewsItem,type NewsLocale,type NewsTopic,type SkyEvent} from '../../../lib/news-public';
import {composeSkyArticle,skyEventLabel} from '../../../lib/news-sky';
import {eventForSigns} from '../../../lib/event-signs';
import {cardOfDay,todayNotes,type TodayNote} from '../../../lib/today-notes';
import {autoPath,fetchAutoIndex,type AutoRow} from '../../../lib/auto-news';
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
function Lead({event,own,locale,now}:{event:SkyEvent;own:NewsItem[];locale:NewsLocale;now:number}){
 const uk=locale==='uk',art=composeSkyArticle(event)!,lines=eventForSigns(event)!,story=own.find(i=>sameEvent(i,event));
 return <section className={hub.lead} aria-labelledby="lead-event" data-testid="news-lead">
  <div className={hub.leadArt}><NewsArt art={art.art} id="lead-event-art" label={(uk?'Схема події: ':'Event diagram: ')+art.headline[locale]}/></div>
  <div className={hub.leadText}>
   <p className={hub.when}><b>{countdown(event.atUtc,now,locale)}</b> <time dateTime={event.atUtc}>{formatKyiv(event.atUtc,locale,{day:'numeric',month:'long'})+(uk?' о ':' at ')+kyivTime(event.atUtc)}</time></p>
   <h2 id="lead-event">{story?<Link href={storyPath(story,locale)}>{skyEventLabel(event)[locale]}</Link>:skyEventLabel(event)[locale]}</h2>
   <SignLens locale={locale} lines={lines}/>
   {story&&<Link className={hub.more} href={storyPath(story,locale)}>{uk?'Читати про подію':'Read about the event'}</Link>}
  </div>
 </section>;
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
function Stories({items,locale,now}:{items:NewsItem[];locale:NewsLocale;now:number}){
 const uk=locale==='uk',list=items.filter(i=>i.event&&composeSkyArticle(i.event)).slice(0,6);
 if(!list.length)return null;
 return <section aria-labelledby="news-latest"><h2 id="news-latest" className={hub.h2}>{uk?'Останні статті':'Latest articles'}</h2>
  <ul className={hub.stories}>{list.map(i=>{const a=composeSkyArticle(i.event!,null,now)!;return <li key={i.id} data-story-id={i.id} data-published={newsFeedDate(i)}>
   <OwnThumb item={i}/><div><h3><Link href={storyPath(i,locale)}>{a.headline[locale]}</Link></h3><p>{a.lead[locale]}</p></div></li>;})}</ul></section>;
}

/** «Тиждень у небі» and «Небо місяця»: newest of each kind (they publish themselves). */
function Rubrics({own,locale}:{own:NewsItem[];locale:NewsLocale}){
 const pick=(kind:'week'|'month')=>own.filter(i=>i.rubric?.kind===kind).sort((a,b)=>a.rubric!.key.localeCompare(b.rubric!.key));
 const today=kyivDate();
 const weeks=pick('week'),months=pick('month');
 // Current period first; the next one appears as soon as it is published.
 const curWeek=[...weeks].reverse().find(i=>i.rubric!.key<=today)||weeks[0];
 const nextWeek=weeks.find(i=>i.rubric!.key>today);
 const curMonth=[...months].reverse().find(i=>i.rubric!.key<=today.slice(0,7))||months[0];
 const nextMonth=months.find(i=>i.rubric!.key>today.slice(0,7));
 const list=[curWeek,nextWeek,curMonth,nextMonth].filter((x,i,all):x is NewsItem=>Boolean(x)&&all.findIndex(y=>y?.id===x!.id)===i);
 if(!list.length)return null;
 return <section className={styles.rubrics} aria-labelledby="news-rubrics">
  <div className={styles.sectionHead}><h2 id="news-rubrics">{locale==='uk'?'Рубрики Galaxiora':'Galaxiora rubrics'}</h2></div>
  <div className={styles.rubricGrid}>{list.map(i=><Link key={i.id} href={storyPath(i,locale)} className={styles.rubricCard} data-story-id={i.id} data-published={newsFeedDate(i)}>
   <OwnThumb item={i}/>
   <div><span className={styles.topicDot} style={{color:'#E7BD72'}}>{i.rubric!.kind==='week'?(locale==='uk'?'Тиждень у небі':'Week in the sky'):(locale==='uk'?'Небо місяця':'Sky this month')}</span>
    <h3>{newsTitle(i,locale)?.replace(/^Тиждень у небі: |^The week in the sky: /,'').replace(/:.*$/,'')}</h3></div>
  </Link>)}</div>
 </section>;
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

/** Articles written for the site: the newest first, no topic twice in a row on the front page. */
function Fresh({rows,topic,locale}:{rows:AutoRow[];topic?:NewsTopic;locale:NewsLocale}){
 const uk=locale==='uk',list=topic?rows.filter(r=>r.topic===topic).slice(0,12):rows.filter((r,i)=>rows.findIndex(x=>x.topic===r.topic)===i).slice(0,8);
 if(!list.length)return null;
 return <section aria-labelledby="news-fresh" data-testid="auto-news"><h2 id="news-fresh" className={hub.h2}>{uk?'Читати сьогодні':'Read today'}</h2>
  <ul className={hub.fresh}>{list.map(r=><li key={r.id}><small style={{color:TOPIC_COPY[r.topic].color}}>{r.rubric?r.rubric[locale]:uk?TOPIC_COPY[r.topic].uk:TOPIC_COPY[r.topic].en}</small>
   <h3><Link href={autoPath(r,locale)} prefetch={false}>{r[locale].title}</Link></h3><p>{r[locale].lead}</p></li>)}</ul></section>;
}

export default async function NewsPortal({locale,topic}:{locale:NewsLocale;topic?:NewsTopic}){
 const now=Date.now(),today=kyivDate(new Date(now)),uk=locale==='uk',sky=!topic||SKY_TOPICS.includes(topic);
 const fresh=await fetchAutoIndex();
 const [own,all]=sky?await Promise.all([fetchNewsFeed({locale,scope:'own',limit:48,sort:'latest'}),fetchSkyEvents(kyivDate(new Date(now-2*DAY)),30)]):[{items:[] as NewsItem[]},[] as SkyEvent[]];
 const events=all.filter(e=>!(e.kind==='sidereal_ingress'&&e.body==='Moon')),items=own.items.filter(isOwn);
 const lead=sky?leadEvent(events,now):null,notes=todayNotes(today,now),shown=topic?notes.filter(n=>n.topic===topic):notes;
 const card=cardOfDay(today),face=tarotDeckArt(card.id),meaning=card[locale];
 const copy=topic?TOPIC_COPY[topic]:null,archive=topic?[]:ownStoryLinks(items,locale,now);
 const date=formatKyiv(new Date(now).toISOString(),locale,{weekday:'long',day:'numeric',month:'long'});
 const tarot=(!topic||topic==='tarot')&&face?<DayCard locale={locale} card={{date:today,name:card.name[locale],keys:meaning.k.join(', '),text:meaning.u+' '+meaning.a,href:'/'+locale+'/tarot/cards/'+card.slug,src:face.src,srcSet:face.srcSet,back:TAROT_DECK_BACK}}/>:null;
 return <PortalShell locale={locale} active="news" languagePath={topic?'news/'+topic:'news'}>
  <div className={styles.wrap}>
   <header className={hub.head}>
    {topic&&<nav className={styles.crumbs} aria-label={uk?'Хлібні крихти':'Breadcrumbs'}><Link href={'/'+locale+'/news'}>{uk?'Новини неба':'Sky news'}</Link></nav>}
    <h1>{copy?(uk?copy.uk:copy.en):(uk?'Що зараз на небі':'What is in the sky now')}</h1>
    <p>{topic?(uk?copy!.leadUk:copy!.leadEn):date.charAt(0).toUpperCase()+date.slice(1)}</p>
   </header>
   {lead&&<Lead event={lead} own={items} locale={locale} now={now}/>}
   <NewsTabs locale={locale} active={topic||'all'}/>
   <section aria-labelledby="news-today-notes" data-testid="today-notes"><h2 id="news-today-notes" className={hub.h2}>{uk?'Сьогодні':'Today'}</h2>
    <div className={topic?hub.single:hub.today}>{tarot}{shown.length>0&&<ul className={hub.notes}>{shown.map(n=><Note key={n.topic} note={n} locale={locale}/>)}</ul>}</div></section>
   <Fresh rows={fresh} topic={topic} locale={locale}/>
   {sky&&<div className={hub.two}><Calendar events={events} own={items} locale={locale} now={now}/><Stories items={topic?items.filter(i=>i.topic===topic):items} locale={locale} now={now}/></div>}
   {sky&&<Rubrics own={items.slice(0,24)} locale={locale}/>}
   {archive.length>0&&<details className={hub.archive}><summary>{uk?'Усі події та огляди':'All events and reports'}</summary>
    <ul>{archive.map(({href,title})=><li key={href}><Link href={href} prefetch={false}>{title}</Link></li>)}</ul></details>}
  </div>
 </PortalShell>;
}
