'use client';
/** Share a public page: plain links opened by the visitor, no third-party scripts or trackers. */
import {useEffect,useState} from 'react';
import type {HoroLocale} from '../../../lib/horoscope-signs';
import styles from './Sky.module.css';
export default function ShareRow({locale,text,path,title,image,only}:{locale:HoroLocale;text:string;path:string;title?:string;image?:string;only?:string[]}){
 const uk=locale==='uk',[native,setNative]=useState(false),[done,setDone]=useState(false);
 useEffect(()=>{setNative(typeof navigator.share==='function');},[]);
 const url='https://galaxiora.com'+path,u=encodeURIComponent(url),t=encodeURIComponent(text);
 const links=[['Telegram','https://t.me/share/url?url='+u+'&text='+t],['Viber','viber://forward?text='+encodeURIComponent(text+' '+url)],
  ['WhatsApp','https://wa.me/?text='+encodeURIComponent(text+' '+url)],['Facebook','https://www.facebook.com/sharer/sharer.php?u='+u],['X','https://twitter.com/intent/tweet?url='+u+'&text='+t]];
 const copy=async()=>{try{await navigator.clipboard.writeText(text+' '+url);setDone(true);setTimeout(()=>setDone(false),2500);}catch{setDone(false);}};
 const [picture,setPicture]=useState<'idle'|'busy'|'done'|'error'>('idle');
 // Phones open the system sheet (Instagram, Telegram…); elsewhere the picture is downloaded.
 const story=async()=>{
  if(!image)return;setPicture('busy');
  try{
   const r=await fetch(image);if(!r.ok)throw Error();
   const file=new File([await r.blob()],'galaxiora-passport.png',{type:'image/png'});
   if(typeof navigator.canShare==='function'&&navigator.canShare({files:[file]}))await navigator.share({files:[file],text:text+' '+url});
   else{const a=document.createElement('a'),href=URL.createObjectURL(file);a.href=href;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(href),10000);}
   setPicture('done');
  }catch(e){setPicture(e instanceof Error&&e.name==='AbortError'?'idle':'error');}
 };
 return <section className={styles.share} aria-label={uk?'Поділитися':'Share'}>
  <h2>{title??(uk?'Надішліть тому, кого це стосується':'Send it to someone it fits')}</h2>
  <div>
   {image&&<button type="button" className={styles.primary} disabled={picture==='busy'} onClick={()=>void story()}>{picture==='busy'?(uk?'Готуємо…':'Preparing…'):picture==='done'?(uk?'Готово':'Done'):(uk?'Картинка для сторіз':'Picture for stories')}</button>}
   {native&&<button type="button" className={image?undefined:styles.primary} onClick={()=>{void navigator.share({title:text,text,url}).catch(()=>undefined);}}>{uk?'Поділитися':'Share'}</button>}
   {links.filter(([name])=>!only||only.includes(name)).map(([name,href])=><a key={name} href={href} target={href.startsWith('http')?'_blank':undefined} rel="noopener noreferrer">{name}</a>)}
   <button type="button" onClick={()=>void copy()}>{done?(uk?'Скопійовано':'Copied'):(uk?'Копіювати':'Copy')}</button>
  </div>
  {picture==='error'&&<p role="alert">{uk?'Не вдалося підготувати картинку. Спробуйте ще раз.':'The picture could not be prepared. Try again.'}</p>}
 </section>;
}
