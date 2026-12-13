'use client';
import {useState} from 'react';
import type {NewsLocale,NewsReference} from '../../../lib/news-public';
import styles from './News.module.css';
export default function NewsReferencePanel({locale,items}:{locale:NewsLocale;items:NewsReference[]}){
 const [format,setFormat]=useState<Exclude<NewsReference['format'],'forum'>>('video');
 const uk=locale==='uk';
 const names={video:uk?'Відео':'Videos',research:uk?'Дослідження':'Research',social:uk?'Дописи партнерів':'Partner posts'};
 const formats=(['video','research','social'] as const).filter(f=>items.some(r=>r.format===f));
 if(!formats.length)return null;
 const current=formats.includes(format)?format:formats[0];
 return <section className={styles.freshSection} aria-labelledby="news-new-formats">
  <div className={styles.sectionHead}><h2 id="news-new-formats">{uk?'Нові матеріали за темою':'Recent related materials'}</h2></div>
  <div role="group" aria-label={uk?'Формат матеріалу':'Material format'} style={{display:'flex',gap:8,flexWrap:'wrap'}}>
   {formats.map(f=><button type="button" key={f} aria-pressed={current===f} onClick={()=>setFormat(f)}>{names[f]}{f==='video'?'':' ('+items.filter(r=>r.format===f).length+')'}</button>)}
  </div>
  <p className={styles.meta}>{uk?'Оригінальні назви й дати джерел. Не включено до лічильника текстових новин.':'Original source titles and dates. Not included in the text-news count.'}</p>
  <ul className={styles.mini}>{items.filter(r=>r.format===current).slice(0,12).map(r=><li key={r.id}>
   <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a>
   <span>{r.publisher} · <time dateTime={r.dateLabel}>{r.datePrecision==='day'?r.dateLabel:new Intl.DateTimeFormat(uk?'uk-UA':'en-GB',{dateStyle:'medium',timeZone:'Europe/Kyiv'}).format(new Date(r.dateLabel))}</time></span>
  </li>)}</ul>
 </section>;
}
