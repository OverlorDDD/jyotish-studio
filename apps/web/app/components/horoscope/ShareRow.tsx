'use client';
/** Share a public page: plain links opened by the visitor, no third-party scripts or trackers. */
import {useEffect,useState} from 'react';
import type {HoroLocale} from '../../../lib/horoscope-signs';
import styles from './Sky.module.css';
export default function ShareRow({locale,text,path}:{locale:HoroLocale;text:string;path:string}){
 const uk=locale==='uk',[native,setNative]=useState(false),[done,setDone]=useState(false);
 useEffect(()=>{setNative(typeof navigator.share==='function');},[]);
 const url='https://galaxiora.com'+path,u=encodeURIComponent(url),t=encodeURIComponent(text);
 const links=[['Telegram','https://t.me/share/url?url='+u+'&text='+t],['Viber','viber://forward?text='+encodeURIComponent(text+' '+url)],
  ['WhatsApp','https://wa.me/?text='+encodeURIComponent(text+' '+url)],['Facebook','https://www.facebook.com/sharer/sharer.php?u='+u],['X','https://twitter.com/intent/tweet?url='+u+'&text='+t]];
 const copy=async()=>{try{await navigator.clipboard.writeText(text+' '+url);setDone(true);setTimeout(()=>setDone(false),2500);}catch{setDone(false);}};
 return <section className={styles.share} aria-label={uk?'Поділитися':'Share'}>
  <h2>{uk?'Надішліть тому, кого це стосується':'Send it to someone it fits'}</h2>
  <div>
   {native&&<button type="button" className={styles.primary} onClick={()=>{void navigator.share({title:text,text,url}).catch(()=>undefined);}}>{uk?'Поділитися':'Share'}</button>}
   {links.map(([name,href])=><a key={name} href={href} target={href.startsWith('http')?'_blank':undefined} rel="noopener noreferrer">{name}</a>)}
   <button type="button" onClick={()=>void copy()}>{done?(uk?'Скопійовано':'Copied'):(uk?'Копіювати':'Copy')}</button>
  </div>
 </section>;
}
