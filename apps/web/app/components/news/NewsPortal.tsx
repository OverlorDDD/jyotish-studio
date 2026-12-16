/** GalaxiNews front page and topic hubs (server-rendered, crawlable).
 * Lead = our own sky story nearest to now; then world stories without
 * reading-shop blogs; «Небо найближчих днів» and today's Panchanga come
 * straight from the Swiss Ephemeris endpoints. */
import Link from 'next/link';
import PortalShell from '../PortalShell';
import NewsArt from './NewsArt';
import NewsThumb from './NewsThumb';
import NewsRow,{OwnThumb} from './NewsRow';
import NewsFresh from './NewsFresh';
import NewsMore from './NewsMore';
import NewsTabs from './NewsTabs';
import NewsLive from './NewsLive';
import NewsCommunityPanel from './NewsCommunityPanel';
import NewsVideoShelf from './NewsVideoShelf';
import {discussionPicks} from '../../../lib/news-discussions';
import {selectVideoPicks} from '../../../lib/news-video-picks';
export {NewsTabs};
import styles from './News.module.css';
import {TOPIC_COPY,fetchNewsFeed,freshHighlights,fetchNewsReferences,fetchPanchangaToday,fetchPopular,fetchSkyEvents,formatKyiv,isOwn,kyivDate,
 kyivTime,newsTeaser,newsTitle,relativeAge,newsFeedDate,newsDateLabel,sourceLabel,storyPath,
 type NewsItem,type NewsLocale,type NewsTopic,type SkyEvent} from '../../../lib/news-public';
import {composeSkyArticle,skyEventLabel} from '../../../lib/news-sky';
import {LUNAR_ECLIPSE} from '../../../lib/news-video-context';
import {activeNewsTopics,emergingNewsPhrases,topicReferenceTerms} from '../../../lib/news-topic-context';
import {nakshatraLabel,tithiLabel,varaLabel} from '../../../lib/panchanga-city-day';

const SIGN_UK=['Овні','Тельці','Близнюках','Раку','Леві','Діві','Терезах','Скорпіоні','Стрільці','Козерозі','Водолії','Рибах'];
const SIGN_EN=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const PAGE=16;

/** Own sky stories carry their event; rank by closeness of the event to now. */
function pickLead(own:NewsItem[],now:number){
 const scored=own.filter(i=>i.event&&composeSkyArticle(i.event)).map(i=>{
  const dt=Date.parse(i.event!.atUtc)-now;
  // Just happened (≤36h) or coming within 3 days; recent past wins ties.
  const inWindow=dt>-36*3600000&&dt<72*3600000;
  return {i,inWindow,score:Math.abs(dt)*(dt<0?0.8:1)};
 }).filter(x=>x.inWindow).sort((a,b)=>a.score-b.score);
 return scored.map(x=>x.i);
}
function OwnCard({item,locale,big}:{item:NewsItem;locale:NewsLocale;big?:boolean}){
 const art=item.event?composeSkyArticle(item.event):null;
 const title=art?art.headline[locale]:newsTitle(item,locale)||'';
 const lead=art?art.lead[locale]:newsTeaser(item,locale);
 const topic=TOPIC_COPY[item.topic]||TOPIC_COPY.astronomy;
 const label=(locale==='uk'?'Ілюстрація Galaxiora: ':'Galaxiora illustration: ')+title;
 const meta=<span className={styles.meta}>{'Galaxiora · '+(item.event?formatKyiv(item.event.atUtc,locale,{day:'numeric',month:'long'}):relativeAge(item.publishedAt,locale))}</span>;
 if(big)return <Link href={storyPath(item,locale)} className={styles.leadMain} data-story-id={item.id} data-published={newsFeedDate(item)}>
  {art?<NewsArt art={art.art} id={'lead-'+item.id.slice(0,8)} label={label}/>:<OwnThumb item={item} className={styles.sideThumb}/>}
  <div className={styles.leadBody}>
   <span className={styles.topicDot} style={{color:topic.color}}>{locale==='uk'?'Подія неба':'Sky event'}</span>
   <h2>{title}</h2>{lead&&<p>{lead}</p>}<div style={{marginTop:10}}>{meta}</div>
  </div>
 </Link>;
 return <Link href={storyPath(item,locale)} className={styles.side} data-story-id={item.id} data-published={newsFeedDate(item)}>
  {art?<span className={styles.sideArt}><NewsArt art={art.art} id={'side-'+item.id.slice(0,8)} label={label}/></span>:null}
  <div className={styles.sideBody}>
   <span className={styles.topicDot} style={{color:topic.color}}>{locale==='uk'?'Подія неба':'Sky event'}</span>
   <h3>{title}</h3>{meta}
  </div>
 </Link>;
}
function WorldCard({item,locale,now}:{item:NewsItem;locale:NewsLocale;now:number}){
 const title=newsTitle(item,locale);if(!title)return null;
 const topic=TOPIC_COPY[item.topic]||TOPIC_COPY.astrology;
 const credit=item.imageKind==='publisher'?sourceLabel(item,locale):null;
 const text=<div className={styles.sideBody}>
   <span className={styles.topicDot} style={{color:topic.color}}>{locale==='uk'?topic.uk:topic.en}</span>
   <h3 title={title}>{title}</h3><span className={styles.meta}>{sourceLabel(item,locale)+' · '+newsDateLabel(item,locale,now)}</span>
  </div>;
 // Fresh cards share one compact geometry regardless of image provenance.
 // Only openly licensed photos may be shown large on the story page; publisher previews stay small.
 const src=item.imageKind==='licensed'?item.imageUrl||item.thumbUrl:item.thumbUrl;
 return <Link href={storyPath(item,locale)} className={styles.side+' '+styles.sideCompact} data-story-id={item.id} data-published={newsFeedDate(item)} data-testid="news-fresh-card">
  {text}<NewsThumb src={src} topic={item.topic} seed={item.id} locale={locale} credit={credit||(item.imageKind==='licensed'?item.imageCredit:null)}/></Link>;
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

function AboutPanel({locale}:{locale:NewsLocale}){
 return <section className={styles.panel} aria-labelledby="news-about">
  <h2 id="news-about">{locale==='uk'?'Як працює GalaxiNews':'How GalaxiNews works'}</h2>
  <p>{locale==='uk'?'Події неба ми розраховуємо самі — Swiss Ephemeris, сидеричний зодіак Лахірі. Новини світу добираємо з тематичних видань, перекладаємо й завжди ведемо до першоджерела.':
   'We calculate sky events ourselves — Swiss Ephemeris, Lahiri sidereal zodiac. World stories come from subject publications, translated, always linked to the original.'}</p>
  <Link className={styles.panelLink} href={'/'+locale+'/methodology'}>{locale==='uk'?'Редакційні принципи':'Editorial principles'}</Link>
 </section>;
}

export default async function NewsPortal({locale,topic}:{locale:NewsLocale;topic?:NewsTopic}){
 const now=Date.now(),today=kyivDate(new Date(now));
 const [top,latest,own,events,popular,references]=await Promise.all([
  fetchNewsFeed({locale,topic,scope:'fresh',limit:48,sort:'latest'}),
  fetchNewsFeed({locale,topic,limit:PAGE,sort:'editorial'}),
  !topic||topic==='astronomy'||topic==='astrology'||topic==='jyotish'?fetchNewsFeed({locale,scope:'own',limit:24,sort:'latest'}):Promise.resolve({items:[],total:0}),
  !topic||topic==='astronomy'||topic==='astrology'||topic==='jyotish'?fetchSkyEvents(today,14):Promise.resolve([] as SkyEvent[]),
  topic?Promise.resolve([] as NewsItem[]):fetchPopular(locale),
  fetchNewsReferences(topic).catch(()=>[])
 ]);
 const videoPool=references.filter(r=>r.format==='video');
 const videos=selectVideoPicks(videoPool,topic,kyivDate(new Date(now)));
 const discussions=discussionPicks(topic,references);
 const visibleEvents=events.filter(e=>!(e.kind==='sidereal_ingress'&&e.body==='Moon'));
 const leads=topic?pickLead(own.items.filter(i=>i.topic===topic),now):[];
 const world=top.items.filter(i=>!isOwn(i)&&!i.portalPublishedAt&&i.publishedAccuracy==='published'&&Date.parse(i.publishedAt)<=now&&Date.parse(i.publishedAt)>=now-86400000&&newsTitle(i,locale));
 const leadItem=leads[0]||null;
 const sideOwn=leads.slice(1,2);
 const sideWorld=freshHighlights(world,topic?3:8);
 const freshPath='/'+locale+'/news/fresh'+(topic?'?topic='+encodeURIComponent(topic):'');
 const shown=new Set([leadItem?.id,...sideOwn.map(i=>i.id),...sideWorld.map(i=>i.id)].filter(Boolean) as string[]);
 const rows=latest.items.filter(i=>!shown.has(i.id)&&newsTitle(i,locale));
 const primary=rows.filter(i=>i.editorialTier==='primary'),reserve=rows.filter(i=>i.editorialTier!=='primary');
 const copy=topic?TOPIC_COPY[topic]:null;
 const scan=latest.lastScan?.createdAt||top.lastScan?.createdAt;
 const newestAt=latest.items.map(newsFeedDate).filter(x=>Number.isFinite(Date.parse(x))).sort((a,b)=>Date.parse(b)-Date.parse(a))[0];
 const activeTopics=activeNewsTopics(latest.items,locale,now);
 const emerging=emergingNewsPhrases(latest.items,locale,now,new Set(activeTopics.flatMap(g=>g.stories.map(i=>i.id))));
 return <PortalShell locale={locale} active="news" languagePath={topic?'news/'+topic:'news'}>
  <div className={styles.wrap}>
   <header className={styles.masthead}>
    <div>
     {topic&&<nav className={styles.crumbs} aria-label={locale==='uk'?'Хлібні крихти':'Breadcrumbs'}><Link href={'/'+locale+'/news'}>GalaxiNews</Link></nav>}
     <h1>{copy?(locale==='uk'?copy.uk:copy.en):'GalaxiNews'}</h1>
     <p>{copy?(locale==='uk'?copy.leadUk:copy.leadEn):(locale==='uk'?'Новини неба, Джйотиш, Таро, йоги й ведичної традиції — щодня.':'Daily news of the sky, Jyotish, Tarot, yoga and the Vedic tradition.')}</p>
    </div>
    <div className={styles.status}>
     {scan&&<span className={styles.meta}>{(locale==='uk'?'Перевірено джерела ':'Sources checked ')+relativeAge(scan,locale,now)}</span>}
     {top.freshness&&<span className={styles.meta}>{locale==='uk'?'За останні 24 години: ':'Last 24 hours: '}{top.freshness.publisherDated24h}{typeof top.freshness.activePublishers24h==='number'?' · '+(locale==='uk'?'Джерел: ':'Publishers: ')+top.freshness.activePublishers24h:''}</span>}
     {top.freshness&&<span className={styles.meta}>{locale==='uk'?'Сьогодні за Києвом: ':'Today in Kyiv: '}{top.freshness.publisherDatedToday}</span>}
     {typeof latest.freshness?.archiveAddedToday==='number'&&<span className={styles.meta} data-testid="news-archive-added">{locale==='uk'?'Додано з архіву сьогодні: ':'Archive reads added today: '}{latest.freshness.archiveAddedToday}</span>}
     {videos.length>0&&<a href="#news-watch" className={styles.videoJump}>{locale==='uk'?'▶ Відео за темами':'▶ Explore videos'}</a>}
     <NewsFresh locale={locale}/>
     <NewsLive locale={locale} topic={topic} newestAt={newestAt}/>
    </div>
   </header>
   <NewsTabs locale={locale} active={topic||'all'}/>
   <section className={styles.freshSection} aria-labelledby="news-fresh-day">
    <div className={styles.sectionHead}><h2 id="news-fresh-day">{locale==='uk'?'Свіжі новини · 24 години':'Fresh news · 24 hours'}</h2>{top.total>0&&<Link href={freshPath}>{locale==='uk'?'Переглянути всі ':'View all '}{top.total}</Link>}</div>
    {sideWorld.length?<div className={styles.freshGrid}>{sideWorld.map(i=><WorldCard key={i.id} item={i} locale={locale} now={now}/>)}</div>:
     <p className={styles.empty}>{locale==='uk'?'У цій стрічці поки немає підтверджених свіжих публікацій за 24 години. Нижче — інші матеріали.':'No confirmed fresh publisher stories in this feed over the past 24 hours yet. Other stories are below.'}</p>}
   </section>

   <NewsVideoShelf locale={locale} videos={videos} topic={topic}/>
   {/* Reference metadata remains collected independently; do not expose original-language research in the localized editorial feed. */}
   <div className={styles.cols+(topic?'':' '+styles.balancedCols)}>
    <section className={styles.colMain} aria-labelledby="news-latest">
     <div className={styles.sectionHead}><h2 id="news-latest">{topic?(locale==='uk'?'Останні матеріали':'Latest stories'):(locale==='uk'?'Новини та цікаві матеріали':'News & worthwhile reads')}</h2></div>
     {!topic&&<p className={styles.feedIntro}>{locale==='uk'?'Усі вісім тем в одній стрічці. Свіжі новини та актуальні матеріали з архівів.':'All eight topics in one feed, with recent news and relevant archive reads.'}</p>}
     {primary.length?<ul data-testid="news-primary-stories" className={styles.list+(topic?'':' '+styles.balancedList)}>{primary.map(i=><NewsRow key={i.id} item={i} locale={locale} now={now}/>)}</ul>:
      !reserve.length&&!videos.length&&!discussions.length&&<p className={styles.empty}>{locale==='uk'?'Матеріалів у цій темі поки немає. Загляньте в інші теми або поверніться пізніше.':'No stories in this topic yet. Try another topic or come back later.'}</p>}
     {reserve.length>0&&<ul data-testid="news-reserve-stories" className={styles.list+(topic?'':' '+styles.balancedList)}>{reserve.map(i=><NewsRow key={i.id} item={i} locale={locale} now={now}/>)}</ul>}
     <NewsMore locale={locale} topic={topic} startPage={1} pageSize={PAGE} total={latest.total} seen={[...shown,...rows.map(r=>r.id)]}/>
     {discussions.length>0&&<section className={styles.mixedShelf} aria-labelledby="news-discussions"><h2 id="news-discussions">{locale==='uk'?'Обговорення спільнот':'Community discussions'}</h2><p>{locale==='uk'?'Редакційна добірка відкритих дискусій англійською. Думки учасників не є перевіреними рекомендаціями.':'Editorial picks of public discussions in English. Participants’ opinions are not verified advice.'}</p><ul className={styles.mixedGrid}>{discussions.map(d=><li key={d.url} className={styles.card}><span className={styles.meta}>{d.source}{d.dateLabel?' · '+formatKyiv(d.dateLabel,locale,{year:'numeric',month:'short',day:'numeric'}):''}</span><h3><a href={d.url} target="_blank" rel="noopener noreferrer">{d.label[locale]}</a></h3></li>)}</ul></section>}
    </section>
    <aside className={styles.colSide} aria-label={locale==='uk'?'Додатково':'More'}>
     <TodayPanel locale={locale}/>
     <NewsCommunityPanel locale={locale}/>
     {topic&&<section className={styles.panel} aria-labelledby="news-reference"><h2 id="news-reference">{locale==='uk'?'Довідник за темою':'Topic reference'}</h2><ul className={styles.mini}>{topicReferenceTerms(topic).map(term=><li key={term.key}><Link href={'/'+locale+'/'+term.href}>{term.label[locale]}</Link><span>{term.note[locale]}</span></li>)}</ul></section>}
     {topic==='astronomy'&&<section className={styles.panel} aria-labelledby="news-video"><h2 id="news-video">{locale==='uk'?'Як відбувається місячне затемнення':'How a lunar eclipse works'}</h2><p>{locale==='uk'?'Пояснення NASA англійською мовою.':'An explanation by NASA, in English.'}</p><a className={styles.panelLink} href={LUNAR_ECLIPSE.url} target="_blank" rel="noopener noreferrer">{LUNAR_ECLIPSE.title} · {LUNAR_ECLIPSE.publisher}</a></section>}
     {popular.length>=3&&<section className={styles.panel} aria-labelledby="news-popular">
      <h2 id="news-popular">{locale==='uk'?'Найчитаніше за тиждень':'Most read this week'}</h2>
      <ol className={styles.mini+' '+styles.popular}>{popular.map(i=><li key={i.id}><Link href={storyPath(i,locale)}>{(isOwn(i)&&i.event?composeSkyArticle(i.event)?.headline[locale]:null)||newsTitle(i,locale)}</Link>
       <span>{sourceLabel(i,locale)}</span></li>)}</ol>
     </section>}
     {(activeTopics.length>0||emerging.length>0)&&<details className={styles.panel+' '+styles.contextDetails}>
      <summary>{locale==='uk'?'Теми останніх матеріалів':'Topics in recent stories'}</summary>
      <ul className={styles.mini}>{activeTopics.map(({term,stories})=><li key={term.key}>
       <Link href={'/'+locale+'/'+term.href}>{term.label[locale]}</Link><span>{term.note[locale]}</span>
       {stories.map(i=><span key={i.id}><Link href={storyPath(i,locale)}>{newsTitle(i,locale)}</Link></span>)}
      </li>)}{emerging.map(g=><li key={'emerging-'+g.key}>
       <b>{g.label}</b>
       {g.stories.map(i=><span key={i.id}><Link href={storyPath(i,locale)}>{newsTitle(i,locale)}</Link></span>)}
      </li>)}</ul>
     </details>}
     <AboutPanel locale={locale}/>
    </aside>
   </div>

   <div className={styles.skyAfter}>
    {(leadItem||sideOwn.length>0)&&<section className={styles.lead} aria-label={locale==='uk'?'Події неба':'Sky events'}>{leadItem&&<OwnCard item={leadItem} locale={locale} big/>}{sideOwn.length>0&&<div className={styles.leadSide}>{sideOwn.map(i=><OwnCard key={i.id} item={i} locale={locale}/>)}</div>}</section>}
    <SkyStrip events={visibleEvents} own={own.items} locale={locale} now={now}/>
    {(!topic||topic==='astrology'||topic==='jyotish'||topic==='astronomy')&&<Rubrics own={own.items} locale={locale}/>}
   </div>
  </div>
 </PortalShell>;
}
