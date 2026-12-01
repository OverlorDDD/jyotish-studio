'use client';
import {useEffect,useRef,useState} from 'react';
import {biorhythms,dayCount,localDay} from '../../../lib/aura/core';
import {selectBirthDate,validBirthDate} from '../../../lib/aura/birth-profile';
import BiorhythmChart from './BiorhythmChart';
import styles from './Aura.module.css';
export default function BiorhythmOnly({locale,embedded=false}:{locale:'uk'|'en';embedded?:boolean}){
 const uk=locale==='uk',t=(u:string,e:string)=>uk?u:e;
 const [birth,setBirth]=useState(''),[today,setToday]=useState(''),[result,setResult]=useState<{birth:string;day:string;days:number;values:number[]}|null>(null);
 const edited=useRef(false);
 useEffect(()=>{setToday(localDay());if(embedded)return;const abort=new AbortController();void fetch('/api/v1/personal/profile',{credentials:'same-origin',cache:'no-store',signal:abort.signal}).then(r=>r.ok?r.json():null).then(p=>{if(!abort.signal.aborted&&!edited.current){const v=selectBirthDate(p,localDay());if(v)setBirth(v.date);}}).catch(()=>{});return()=>abort.abort();},[embedded]);
 return <section className={styles.root}><header className={styles.hero}><small>GALAXIORA · EL HOLÍSTICO</small><h1>{t('Біоритми','Biorhythms')}</h1><p>{t('Чотири цикли вашого особистого календаря','Four cycles of your personal calendar')}</p></header>
 <form className={styles.formPanel+' '+styles.form} onSubmit={e=>{e.preventDefault();const day=localDay();if(validBirthDate(birth,day))setResult({birth,day,days:dayCount(birth,day),values:biorhythms(birth,day)});}}>
 <label htmlFor="bio-birth">{t('Дата народження','Date of birth')}</label><input id="bio-birth" type="date" required max={today||undefined} value={birth} onChange={e=>{edited.current=true;setBirth(e.target.value);setResult(null);}}/><button className={styles.primary} disabled={!today||!validBirthDate(birth,today)}>{t('Розрахувати біоритми','Calculate biorhythms')}</button></form>
 {result&&<><div className={styles.printMeta}><p>{t('Дата народження','Birth date')}: {result.birth} · {result.day}</p></div><BiorhythmChart projection locale={locale} today={result.day} days={result.days} values={result.values}/><div className={styles.actions}><button className={styles.primary} onClick={()=>window.print()}>{t('Зберегти PDF','Save PDF')}</button></div></>}
 <footer className={styles.credit}><a href="https://aura.elholistico.com.ar/" target="_blank" rel="noreferrer">Aura Reader · Javier Scavino · El Holístico</a><small>{t('Календарна модель циклів 23, 28, 33 і 53 дні.','Calendar model of 23, 28, 33 and 53 day cycles.')}</small></footer></section>;
}
