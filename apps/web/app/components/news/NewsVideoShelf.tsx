import {validReference,formatKyiv,type NewsReference,type NewsLocale} from '../../../lib/news-public';
import styles from './News.module.css';

/** NEWS4 owner scope: link only. No player, cookies, thumbnails or browser API calls. */
export default function NewsVideoShelf({locale,videos}:{locale:NewsLocale;videos:NewsReference[]}){
 const uk=locale==='uk';
 const rows=videos.filter(v=>v.format==='video'&&validReference(v));
 if(!rows.length)return null;
 return <section className={styles.mixedShelf} aria-labelledby="news-watch">
  <h2 id="news-watch">{uk?'Відео за темою':'Videos to explore'}</h2>
  <p>{uk?'YouTube · Оригінальні назви й дати публікації.':'YouTube · Original titles and publication dates.'}</p>
  <ul className={styles.mixedGrid}>{rows.map(v=><li key={v.id} className={styles.card}>
    <span className={styles.meta}>YouTube · {v.publisher} · {formatKyiv(v.dateLabel,locale,{year:'numeric',month:'short',day:'numeric'})}</span>
    <h3><a href={v.url} target="_blank" rel="noopener noreferrer">{v.title}</a></h3>
    <a className={styles.panelLink} href={v.url} target="_blank" rel="noopener noreferrer">{uk?'Дивитися на YouTube':'Watch on YouTube'}</a>
  </li>)}</ul>
 </section>;
}
