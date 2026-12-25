'use client';
/** One field, birth date → the reader's Western sign. Uses the public passport
 * calculation; the date is sent once and not kept, only the resulting signs are.
 * Someone already known is not asked again: the account's saved chart comes first,
 * then the signs remembered in this browser. */
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {rememberSigns} from './MySign';
import {loadMySigns} from '../../../lib/my-signs';
import {passportSigns} from '../../../lib/passport-code';
import {SIGNS,glyph,signPath,type HoroLocale} from '../../../lib/horoscope-signs';
import styles from './Sky.module.css';
type Result={western:{sunSign:number};vedic:{sunSign:number;moonSigns:number[]};ayanamshaDegrees:number|null;timeKnown:boolean};
export default function BirthSign({locale}:{locale:HoroLocale}){
 const uk=locale==='uk',[date,setDate]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(false),[res,setRes]=useState<Result|null>(null);
 const [account,setAccount]=useState(false);
 useEffect(()=>{
  let live=true;
  try{const old=JSON.parse(localStorage.getItem('gx-passport-result')||'null') as Result|null;if(passportSigns(old))setRes(old);}catch{/* storage blocked */}
  void loadMySigns().then(mine=>{
   const s=mine?.status==='available'?mine.signs:null;
   if(!live||!s)return;
   setAccount(true);setRes({western:{sunSign:s.westernSun},vedic:{sunSign:s.vedicSun,moonSigns:[s.moon]},ayanamshaDegrees:null,timeKnown:true});
  });
  return ()=>{live=false;};
 },[]);
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault();if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
  setBusy(true);setError(false);
  try{
   const r=await fetch('/api/v1/horoscope/v3/passport',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',body:JSON.stringify({date,zone:'Europe/Kyiv'})});
   if(!r.ok)throw Error();
   const v=await r.json() as Result,west=SIGNS[v.western.sunSign-1];
   if(!west)throw Error();
   setAccount(false);setRes(v);rememberSigns({western:west.slug,...(v.vedic.moonSigns.length===1?{vedic:SIGNS[v.vedic.moonSigns[0]-1].slug}:{})});
   try{localStorage.setItem('gx-passport-result',JSON.stringify(v));}catch{/* private mode */}
  }catch{setError(true);}finally{setBusy(false);}
 };
 const w=res?SIGNS[res.western.sunSign-1]:null,v=res?SIGNS[res.vedic.sunSign-1]:null;
 return <div className={styles.birth} data-testid="birth-sign">
  {!w||!v?<form onSubmit={submit}>
   <label htmlFor="bs-date">{uk?'Ваша дата народження':'Your birth date'}</label>
   <div><input id="bs-date" type="date" required min="1900-01-01" max="2099-12-31" value={date} onChange={e=>setDate(e.target.value)}/>
    <button type="submit" className={styles.primary} disabled={busy}>{busy?(uk?'Дивимось…':'Looking…'):(uk?'Мій день':'My day')}</button></div>
   <p role={error?'alert':undefined}>{error?(uk?'Не вдалося порахувати. Перевірте дату й спробуйте ще раз.':'Could not calculate. Check the date and try again.'):(uk?'Без реєстрації. Дату не зберігаємо.':'No sign-up. We do not keep the date.')}</p>
  </form>:<div aria-live="polite">
   <p className={styles.birthRes}><span aria-hidden="true">{glyph(w)}</span> {uk?'Ви '+w.uk:'You are '+w.en}{v.n!==w.n&&<small>{uk?'А у ведичній астрології Сонце — '+v.uk:'In Vedic astrology your Sun is '+v.en}</small>}</p>
   <div><Link className={styles.primary} href={signPath(locale,'western',w.slug)}>{uk?'Мій гороскоп на сьогодні':'My horoscope today'}</Link>
    <Link className={styles.quiet} href={'/'+locale+'/horoscope/my-sign'}>{uk?'Чому знаки різні':'Why the signs differ'}</Link></div>
   <p>{account?(uk?'За картою з вашого акаунта. ':'From the chart in your account. '):''}<button type="button" className={styles.again} onClick={()=>{setRes(null);setDate('');}}>{uk?'Інша дата':'Another date'}</button></p>
  </div>}
 </div>;
}
