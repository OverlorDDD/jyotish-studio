/** The article itself, exactly as readers see it. The editor draws the same component for its preview. */
import Link from 'next/link';
import EditorialBody from '../EditorialBody';
import CoverArt,{CoverCredit} from './CoverArt';
import styles from './News.module.css';
import hub from './NewsHub.module.css';
import {TOPIC_COPY,formatKyiv,topicPath,type NewsLocale} from '../../../lib/news-public';
import {storyCover,type Cover} from '../../../lib/news-cover';
import type {AutoArticle} from '../../../lib/auto-news';
function aiNote(a:AutoArticle,uk:boolean){
 if(a.ai===false)return '';
 if(a.languages)return uk?'Текст підготував ШІ, відредагувала редакція Galaxiora.':'Prepared with AI and edited by the Galaxiora team.';
 return a.sources.length?(uk?'Текст підготував ШІ Galaxiora на основі цих матеріалів. Факти перевірено автоматично.':'Written by Galaxiora’s AI from these reports. Facts were checked automatically.'):
  (uk?'Текст підготував ШІ на основі матеріалів і розрахунків Galaxiora.':'Written by AI from Galaxiora’s own texts and calculations.');
}
export default function StoryText({article:a,locale,share,cover}:{article:AutoArticle;locale:NewsLocale;share?:string;cover?:Cover}){
 const uk=locale==='uk',t=a[locale],topic=TOPIC_COPY[a.topic],art=cover||storyCover({id:a.id,topic:a.topic,titleEn:a.en.title,cover:a.cover}),note=aiNote(a,uk);
 return <article className={styles.article} data-testid="auto-story">
  <nav className={styles.crumbs} aria-label={uk?'Хлібні крихти':'Breadcrumbs'}><Link href={'/'+locale+'/news'}>{uk?'Новини':'News'}</Link> <span aria-hidden="true">/</span> <Link href={topicPath(a.topic,locale)}>{uk?topic.uk:topic.en}</Link></nav>
  {a.rubric&&<span className={styles.topicDot} style={{color:topic.color}}>{a.rubric[locale]}</span>}
  <h1>{t.title}</h1><p className={styles.standfirst}>{t.lead}</p>
  <div className={styles.byline}><span><b>Galaxiora</b></span><time dateTime={a.publishedAt}>{formatKyiv(a.publishedAt,locale,{day:'numeric',month:'long',year:'numeric'})}</time>
   {share&&<span className={styles.share}><a href={'https://t.me/share/url?url='+encodeURIComponent(share)+'&text='+encodeURIComponent(t.title)} target="_blank" rel="noopener noreferrer">{uk?'Поділитися в Telegram':'Share on Telegram'}</a></span>}</div>
  <div className={hub.storyCover}><CoverArt cover={art} large eager/>{!art.own&&<CoverCredit locale={locale}/>}</div>
  {t.body?<EditorialBody body={t.body} locale={locale}/>:t.sections.map((s,i)=><section key={i}><h2>{s.heading}</h2>{s.paragraphs.map((p,k)=><p key={k}>{p}</p>)}</section>)}
  {a.links.length>0&&<p className={hub.inner}>{a.links.map((l,i)=><span key={l.path}>{i>0&&' · '}<Link href={'/'+locale+'/'+l.path}>{l.label[locale]}</Link></span>)}</p>}
  {(a.sources.length>0||note)&&<footer className={hub.sources}>{a.sources.length>0&&<><h2>{uk?'Джерела':'Sources'}</h2><ul>{a.sources.map(s=><li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer nofollow">{s.title}</a> ({s.publisher})</li>)}</ul></>}
   {note&&<p>{note}</p>}</footer>}
 </article>;
}
