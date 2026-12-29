'use client';
/** Opening the admin panel marks this browser as the owner's, so its visits stop counting as visitors. */
import {useEffect,useState} from 'react';
import {OWNER_KEY} from '../../lib/first-party-analytics';
import styles from './AdminAnalyticsPanel.module.css';
export default function OwnerBrowser({locale}:{locale:'uk'|'en'}){
 const uk=locale==='uk',[skip,setSkip]=useState<boolean|null>(null);
 const save=(value:boolean)=>{try{localStorage.setItem(OWNER_KEY,value?'1':'0');setSkip(value);window.dispatchEvent(new Event('galaxiora:analytics-choice'));}catch{setSkip(null);}};
 useEffect(()=>{let saved:string|null=null;try{saved=localStorage.getItem(OWNER_KEY);}catch{return;}if(saved===null)save(true);else setSkip(saved==='1');},[]);
 if(skip===null)return null;
 return <button type="button" role="switch" aria-checked={skip} className={styles.owner} data-testid="owner-browser" onClick={()=>save(!skip)}
  title={uk?'Діє лише в цьому браузері. На телефоні чи іншому комп’ютері відкрийте цю панель один раз.':'Works in this browser only. Open this panel once on every other device.'}>
  <span className={styles.knob} aria-hidden="true"/>{uk?'Не рахувати мої візити':'Do not count my visits'}</button>;
}
