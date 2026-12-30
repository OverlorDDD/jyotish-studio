'use client';
/** Preferences that used to live on the personal page: time zone, breathing practice and news topics. */
import {useEffect,useState} from 'react';
import {readApiJson} from '../../../lib/api-response';
import type {PortalLocale} from '../../../lib/brand';
import styles from './MyUniverse.module.css';
type Profile={currentTimeZone:string;favoritePractice:string;newsTopics:string[]};
const NEWS=[['astronomy','Астрономія','Astronomy'],['jyotish','Джйотіш','Jyotish'],['tarot','Таро','Tarot'],['yoga','Йога','Yoga'],['vedic-traditions','Ведична традиція','Vedic traditions'],['academy','Академія','Academy']] as const;
const PRACTICES=[['box','Квадратне дихання','Box breathing'],['equal','Рівномірне дихання','Equal breathing'],['extended','Подовжений видих','Extended exhale']] as const;
export default function PersonalSettings({locale}:{locale:PortalLocale}){
 const uk=locale==='uk',[p,setP]=useState<Profile|null>(null),[state,setState]=useState<'idle'|'busy'|'saved'|'error'>('idle');
 useEffect(()=>{let live=true;fetch('/api/v1/personal/profile',{credentials:'same-origin',cache:'no-store'}).then(r=>readApiJson<{profile:Profile}>(r)).then(x=>{if(live)setP(x.profile);}).catch(()=>{});return()=>{live=false;};},[]);
 if(!p)return null;
 const save=async()=>{setState('busy');try{await readApiJson(await fetch('/api/v1/personal/profile',{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({currentTimeZone:p.currentTimeZone,preferredLocale:locale,favoritePractice:p.favoritePractice,newsTopics:p.newsTopics})}));setState('saved');}catch{setState('error');}};
 return <details className={styles.settings} data-testid="personal-settings"><summary>{uk?'Налаштування':'Settings'}</summary>
  <label>{uk?'Часовий пояс':'Time zone'}<input value={p.currentTimeZone} maxLength={64} placeholder="Europe/Kyiv" onChange={e=>setP({...p,currentTimeZone:e.target.value})}/></label>
  <label>{uk?'Улюблена дихальна практика':'Favourite breathing practice'}<select value={p.favoritePractice} onChange={e=>setP({...p,favoritePractice:e.target.value})}>{PRACTICES.map(x=><option key={x[0]} value={x[0]}>{x[uk?1:2]}</option>)}</select></label>
  <fieldset><legend>{uk?'Теми новин':'News topics'}</legend>{NEWS.map(([id,a,b])=><label key={id}><input type="checkbox" checked={p.newsTopics.includes(id)} onChange={e=>setP({...p,newsTopics:e.target.checked?[...p.newsTopics,id]:p.newsTopics.filter(x=>x!==id)})}/>{uk?a:b}</label>)}</fieldset>
  <button type="button" className="as-button as-button-primary" disabled={state==='busy'} onClick={()=>void save()}>{uk?'Зберегти':'Save'}</button>
  {state==='saved'&&<p role="status">{uk?'Збережено.':'Saved.'}</p>}{state==='error'&&<p role="alert">{uk?'Не вдалося зберегти. Перевірте часовий пояс, наприклад Europe/Kyiv.':'Could not save. Check the time zone, for example Europe/Kyiv.'}</p>}</details>;
}
