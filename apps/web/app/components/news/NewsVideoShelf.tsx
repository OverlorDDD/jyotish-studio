'use client';
import {useState} from 'react';
import {validReference,formatKyiv,type NewsReference,type NewsLocale} from '../../../lib/news-public';
import styles from './News.module.css';

/** No third-party request until the visitor explicitly enables one player. */
export default function NewsVideoShelf({locale,videos,embedApproved}:{locale:NewsLocale;videos:NewsReference[];embedApproved:boolean}){
 const [playing,setPlaying]=useState<string|null>(null);
 const uk=locale==='uk';
 const rows=videos.filter(v=>v.format==='video'&&validReference(v));
 if(!rows.length)return null;
 return <section className={styles.mixedShelf} aria-labelledby="news-watch">
  <h2 id="news-watch">{uk?'Відео за темою':'Videos to explore'}</h2>
  <p>{uk?'YouTube · Оригінальні назви та дати. Навчальні відео можуть бути корисними роками.':'YouTube · Original titles and dates. Educational videos can remain useful for years.'}</p>
  {embedApproved&&<p>{uk?'Плеєр завантажується після вашої згоди та передає дані YouTube.':'The player loads after you choose to allow it and shares data with YouTube.'} <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">{uk?'Політика Google':'Google privacy policy'}</a></p>}
  <ul className={styles.mixedGrid}>{rows.map(v=>{
   const id=new URL(v.url).searchParams.get('v')!;
   const canPlay=embedApproved&&v.embeddable===true;
   const active=canPlay&&playing===v.id;
   return <li key={v.id} className={styles.card}>
    <span className={styles.meta}>YouTube · {v.publisher} · {formatKyiv(v.dateLabel,locale,{year:'numeric',month:'short',day:'numeric'})}</span>
    <h3>{v.title}</h3>
    <div className={styles.videoActions}>
     {canPlay&&<button type="button" aria-expanded={active} onClick={()=>setPlaying(active?null:v.id)}>{active?(uk?'Закрити плеєр':'Close player'):(uk?'Дозволити та відкрити плеєр':'Allow and open player')}</button>}
     <a className={styles.panelLink} href={v.url} target="_blank" rel="noopener noreferrer">{uk?'На YouTube':'Watch on YouTube'}</a>
    </div>
    {active&&<iframe className={styles.videoFrame} title={v.title} src={'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=0'} referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen/>}
   </li>;
  })}</ul>
 </section>;
}
