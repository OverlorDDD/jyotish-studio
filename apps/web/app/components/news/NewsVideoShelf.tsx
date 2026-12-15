import {validReference,formatKyiv,TOPIC_COPY,topicPath,type NewsReference,type NewsLocale,type NewsTopic} from '../../../lib/news-public';
import Link from 'next/link';
import NewsVideoPreview from './NewsVideoPreview';
import styles from './News.module.css';

/** Link-only video. Official thumbnail (lazy), no player or fabricated recency. */
export default function NewsVideoShelf({locale,videos,topic}:{locale:NewsLocale;videos:NewsReference[];topic?:NewsTopic}){
 const uk=locale==='uk';
 const rows=videos.filter(v=>v.format==='video'&&validReference(v));
 if(!rows.length)return null;
 const first=rows.slice(0,topic?3:8),more=topic?rows.slice(3):[];
 const card=(v:NewsReference)=><li key={v.id} className={styles.videoCard} data-video-topic={v.topic}>
  <NewsVideoPreview video={v} locale={locale}/>
  <div className={styles.videoText}>
   <Link className={styles.topicDot} style={{color:TOPIC_COPY[v.topic].color}} href={topicPath(v.topic,locale)}>{TOPIC_COPY[v.topic][locale]}</Link>
   <h3><a href={v.url} title={v.title} target="_blank" rel="noopener noreferrer">{v.title}</a></h3>
   <span className={styles.meta}>YouTube · {v.publisher} · {formatKyiv(v.dateLabel,locale,{year:'numeric',month:'short',day:'numeric'})}</span>
  </div>
 </li>;
 return <section className={styles.videoShelf} aria-labelledby="news-watch">
  <h2 id="news-watch">{uk?'Відео за темами':'Videos to explore'}</h2>
  <p>{uk?'Нові відео та корисні матеріали з архівів. Оригінальні назви, дати й прев’ю YouTube.':'Recent videos and worthwhile archive picks. Original titles, dates and YouTube thumbnails.'}</p>
  <ul className={styles.videoGrid}>{first.map(card)}</ul>
  {more.length>0&&<details className={styles.videoMore}><summary>{uk?'Більше відео за темою':'More videos in this topic'}</summary><ul className={styles.videoGrid}>{more.map(card)}</ul></details>}
 </section>;
}
