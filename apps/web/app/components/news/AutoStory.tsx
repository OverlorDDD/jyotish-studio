/** One article written for Galaxiora by the news writer or in the editor on the site. */
import Link from 'next/link';
import PortalShell from '../PortalShell';
import {NewsTabs,TodayPanel} from './NewsPortal';
import StoryText from './StoryText';
import styles from './News.module.css';
import {TOPIC_COPY,type NewsLocale} from '../../../lib/news-public';
import {autoPath,fetchAutoIndex,inLocale,languagesOf,type AutoArticle} from '../../../lib/auto-news';
export default async function AutoStory({article:a,locale}:{article:AutoArticle;locale:NewsLocale}){
 const uk=locale==='uk';
 const next=inLocale(await fetchAutoIndex(),locale).filter(r=>r.id!==a.id).sort((x,y)=>Number(y.topic===a.topic)-Number(x.topic===a.topic)).slice(0,5);
 return <PortalShell locale={locale} active="news" languagePath={languagesOf(a).length>1?'news/'+a.id:'news'}>
  <div className={styles.wrap}><NewsTabs locale={locale} active={a.topic}/>
   <div className={styles.story}>
    <StoryText article={a} locale={locale} share={'https://galaxiora.com'+autoPath(a,locale)}/>
    <aside className={styles.aside} aria-label={uk?'Пов’язане':'Related'}><TodayPanel locale={locale}/>
     {next.length>0&&<section className={styles.panel} aria-labelledby="auto-next"><h2 id="auto-next">{uk?'Читайте також':'Read next'}</h2><ul className={styles.mini}>{next.map(r=><li key={r.id}><Link href={autoPath(r,locale)} prefetch={false}>{r[locale].title}</Link><span>{uk?TOPIC_COPY[r.topic].uk:TOPIC_COPY[r.topic].en}</span></li>)}</ul></section>}
    </aside></div></div>
 </PortalShell>;
}
