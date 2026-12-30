'use client';
/** Birth date → Moon sign, for the owner of the page and for the people around. The date goes to the
 * calculation once and is not kept; a name typed here is never sent. */
import {useId,useState} from 'react';
import {fetchPassport,type PassportResult} from '../../../lib/passport-code';
import {SIGNS} from '../../../lib/horoscope-signs';
import {NAKSHATRA_SLUGS,nakshatraSlugByName} from '../../../lib/nakshatra-slugs';
import styles from './MyUniverse.module.css';
export type Found={name:string;moon:number;star:number|null;passport:PassportResult};
export default function MoonForm({lang,withName=false,button,onFound}:{lang:'uk'|'en';withName?:boolean;button:string;onFound:(x:Found)=>void}){
 const uk=lang==='uk',id=useId(),[name,setName]=useState(''),[date,setDate]=useState(''),[time,setTime]=useState(''),[state,setState]=useState<'idle'|'busy'|'error'>('idle'),[choice,setChoice]=useState<PassportResult|null>(null);
 const finish=(r:PassportResult,moon:number)=>{
  const slug=nakshatraSlugByName(r.vedic.nakshatra?.name),star=r.timeKnown&&slug?(NAKSHATRA_SLUGS as readonly string[]).indexOf(slug)+1:null;
  onFound({name:name.trim().slice(0,24),moon,star,passport:{...r,vedic:{...r.vedic,moonSigns:[moon]}}});setName('');setDate('');setTime('');setChoice(null);setState('idle');};
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setState('busy');setChoice(null);
  try{const zone=uk?'Europe/Kyiv':Intl.DateTimeFormat().resolvedOptions().timeZone,r=await fetchPassport({date,time:time||undefined,zone});
   if(r.vedic.moonSigns.length===1)finish(r,r.vedic.moonSigns[0]);else{setChoice(r);setState('idle');}}
  catch{setState('error');}};
 return <form className={styles.form} onSubmit={submit}>
  {withName&&<label htmlFor={id+'n'}>{uk?'Імʼя':'Name'}<input id={id+'n'} required maxLength={24} autoComplete="off" value={name} onChange={e=>setName(e.target.value)} placeholder={uk?'Мама':'Mom'}/></label>}
  <label htmlFor={id+'d'}>{uk?'Дата народження':'Birth date'}<input id={id+'d'} type="date" required min="1900-01-01" max="2099-12-31" value={date} onChange={e=>setDate(e.target.value)}/></label>
  <label htmlFor={id+'t'}>{uk?'Час, якщо знаєте':'Time, if known'}<input id={id+'t'} type="time" value={time} onChange={e=>setTime(e.target.value)}/></label>
  <button type="submit" className="as-button as-button-primary" disabled={state==='busy'}>{state==='busy'?(uk?'Рахуємо…':'Calculating…'):button}</button>
  {state==='error'&&<p role="alert">{uk?'Не вдалося порахувати. Перевірте дату й спробуйте ще раз.':'Could not calculate. Check the date and try again.'}</p>}
  {choice&&<div className={styles.choice} role="group" aria-label={uk?'Оберіть знак Місяця':'Choose the Moon sign'}><p>{uk?'Того дня Місяць перейшов з одного знака в інший. Коли приблизно це було?':'The Moon changed signs that day. Roughly when was the birth?'}</p>
   {choice.vedic.moonSigns.map((n,i)=><button type="button" key={n} className="as-button as-button-secondary" onClick={()=>finish(choice,n)}>{i===0?(uk?'Раніше того дня':'Earlier that day'):(uk?'Пізніше того дня':'Later that day')} · {SIGNS[n-1][lang]}</button>)}</div>}
 </form>;
}
