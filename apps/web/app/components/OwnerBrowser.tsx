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
 return <p className={styles.caption} data-testid="owner-browser"><label><input type="checkbox" checked={skip} onChange={e=>save(e.target.checked)}/> {uk?'Не рахувати мої візити з цього браузера. Відкрийте панель один раз на кожному своєму пристрої.':'Do not count my visits from this browser. Open this panel once on each of your devices.'}</label></p>;
}
