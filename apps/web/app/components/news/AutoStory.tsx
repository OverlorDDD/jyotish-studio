/** One article written for Galaxiora by the news writer, with its sources and an honest note. */
import Link from 'next/link';
import PortalShell from '../PortalShell';
import {NewsTabs,TodayPanel} from './NewsPortal';
import styles from './News.module.css';
import hub from './NewsHub.module.css';
import {TOPIC_COPY,formatKyiv,topicPath,type NewsLocale} from '../../../lib/news-public';
import {storyCover} from '../../../lib/news-cover';
import CoverArt,{CoverCredit} from './CoverArt';
import {autoPath,fetchAutoIndex,type AutoArticle} from '../../../lib/auto-news';
export default async function AutoStory({article:a,locale}:{article:AutoArticle;locale:NewsLocale}){
 const uk=locale==='uk',t=a[locale],topic=TOPIC_COPY[a.topic],path=autoPath(a,locale);
 const next=(await fetchAutoIndex()).filter(r=>r.id!==a.id).sort((x,y)=>Number(y.topic===a.topic)-Number(x.topic===a.topic)).slice(0,5);
 return <PortalShell locale={locale} active="news" languagePath={'news/'+a.id}>
  <div className={styles.wrap}><NewsTabs locale={locale} active={a.topic}/>
   <div className={styles.story}>
    <article className={styles.article} data-testid="auto-story">
     <nav className={styles.crumbs} aria-label={uk?'Хлібні крихти':'Breadcrumbs'}><Link href={'/'+locale+'/news'}>{uk?'Новини':'News'}</Link> <span aria-hidden="true">/</span> <Link href={topicPath(a.topic,locale)}>{uk?topic.uk:topic.en}</Link></nav>
     {a.rubric&&<span className={styles.topicDot} style={{color:topic.color}}>{a.rubric[locale]}</span>}
     <h1>{t.title}</h1><p className={styles.standfirst}>{t.lead}</p>
     <div className={styles.byline}><span><b>Galaxiora</b></span><time dateTime={a.publishedAt}>{formatKyiv(a.publishedAt,locale,{day:'numeric',month:'long',year:'numeric'})}</time>
      <span className={styles.share}><a href={'https://t.me/share/url?url='+encodeURIComponent('https://galaxiora.com'+path)+'&text='+encodeURIComponent(t.title)} target="_blank" rel="noopener noreferrer">{uk?'Поділитися в Telegram':'Share on Telegram'}</a></span></div>
     <div className={hub.storyCover}><CoverArt cover={storyCover({id:a.id,topic:a.topic,titleEn:a.en.title})} large eager/><CoverCredit locale={locale}/></div>
     {t.sections.map((s,i)=><section key={i}><h2>{s.heading}</h2>{s.paragraphs.map((p,k)=><p key={k}>{p}</p>)}</section>)}
     {a.links.length>0&&<p className={hub.inner}>{a.links.map((l,i)=><span key={l.path}>{i>0&&' · '}<Link href={'/'+locale+'/'+l.path}>{l.label[locale]}</Link></span>)}</p>}
     <footer className={hub.sources}>{a.sources.length>0&&<><h2>{uk?'Джерела':'Sources'}</h2><ul>{a.sources.map(s=><li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer nofollow">{s.title}</a> ({s.publisher})</li>)}</ul></>}
      <p>{a.sources.length?(uk?'Текст підготував ШІ Galaxiora на основі цих матеріалів. Факти перевірено автоматично.':'Written by Galaxiora’s AI from these reports. Facts were checked automatically.'):
       (uk?'Текст підготував ШІ на основі матеріалів і розрахунків Galaxiora.':'Written by AI from Galaxiora’s own texts and calculations.')}</p></footer>
    </article>
    <aside className={styles.aside} aria-label={uk?'Пов’язане':'Related'}><TodayPanel locale={locale}/>
     {next.length>0&&<section className={styles.panel} aria-labelledby="auto-next"><h2 id="auto-next">{uk?'Читайте також':'Read next'}</h2><ul className={styles.mini}>{next.map(r=><li key={r.id}><Link href={autoPath(r,locale)} prefetch={false}>{r[locale].title}</Link><span>{uk?TOPIC_COPY[r.topic].uk:TOPIC_COPY[r.topic].en}</span></li>)}</ul></section>}
    </aside></div></div>
 </PortalShell>;
}
