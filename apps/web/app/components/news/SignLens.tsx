'use client';
/** «Що це для мене»: pick a Moon sign once, read your line for every event.
 * The account's chart wins, then the sign remembered in this browser. */
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {SIGNS,glyph,type HoroLocale} from '../../../lib/horoscope-signs';
import {loadMySigns} from '../../../lib/my-signs';
import {rememberSigns} from '../horoscope/MySign';
import styles from './NewsHub.module.css';
export default function SignLens({locale,lines}:{locale:HoroLocale;lines:{house:number;text:{uk:string;en:string}}[]}){
 const uk=locale==='uk',[sign,setSign]=useState(0);
 useEffect(()=>{
  let live=true;
  try{const saved=JSON.parse(localStorage.getItem('gx-horo-sign')||'{}') as {vedic?:string},s=SIGNS.find(x=>x.slug===saved.vedic);if(s)setSign(s.n);}catch{/* storage blocked */}
  void loadMySigns().then(m=>{if(live&&m?.status==='available'&&m.signs)setSign(m.signs.moon);});
  return ()=>{live=false;};
 },[]);
 const line=sign?lines[sign-1]:null;
 return <div className={styles.lens} data-testid="sign-lens">
  <p id="lens-label"><b>{uk?'Що це для вас?':'What does it mean for you?'}</b> {uk?'Оберіть знак Місяця.':'Choose your Moon sign.'}</p>
  <div className={styles.lensSigns} role="group" aria-labelledby="lens-label">{SIGNS.map(s=><button key={s.slug} type="button" aria-pressed={s.n===sign} aria-label={uk?s.uk:s.en} title={uk?s.uk:s.en}
   onClick={()=>{setSign(s.n);rememberSigns({vedic:s.slug});}}>{glyph(s)}</button>)}</div>
  <div aria-live="polite">{line?<p className={styles.lensText}><b>{uk?SIGNS[sign-1].uk:SIGNS[sign-1].en}. </b>{line.text[locale]}</p>:
   <p className={styles.lensHint}><Link href={'/'+locale+'/astrology/jyotish'}>{uk?'Не знаю свого знака Місяця':'I don’t know my Moon sign'}</Link></p>}</div>
 </div>;
}
