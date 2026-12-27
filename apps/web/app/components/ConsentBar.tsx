'use client';
/** One quiet question at the bottom of a public page. Without it the only place to agree was the
 * privacy page, so Google Analytics saw the owner and nobody else. Both answers cost one click,
 * neither is preselected, and nothing loads from Google before «yes». */
import {useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';
import Link from 'next/link';
import {OWN_CHOICE,OWN_DAY,OWN_EVENT,ownerBrowser,privacySignal,publicSection} from '../../lib/first-party-analytics';
import styles from './ConsentBar.module.css';
/** A person who has just got an answer reads it first; the question comes back after this pause. */
const READING_PAUSE=20000;
const GA_CHOICE='galaxiora-analytics-choice-v1';
export default function ConsentBar(){
 const pathname=usePathname()||'',[open,setOpen]=useState(false),uk=pathname.startsWith('/uk');
 useEffect(()=>{
  setOpen(false);
  // Robots and test browsers cannot agree to anything; a browser-wide «do not track me» is already an answer.
  if(navigator.webdriver||privacySignal()||ownerBrowser()||!publicSection(pathname,navigator.userAgent))return;
  try{if(localStorage.getItem(GA_CHOICE)||localStorage.getItem(OWN_CHOICE))return;}catch{return;}
  let timer=setTimeout(()=>setOpen(true),2500);
  const later=(e:Event)=>{if(!['natal_signs_shown','public_tool_completed'].includes((e as CustomEvent).detail?.name))return;
   clearTimeout(timer);setOpen(false);
   timer=setTimeout(()=>{try{if(localStorage.getItem(GA_CHOICE)||localStorage.getItem(OWN_CHOICE))return;}catch{return;}setOpen(true);},READING_PAUSE);};
  window.addEventListener('galaxiora:growth',later);
  return ()=>{clearTimeout(timer);window.removeEventListener('galaxiora:growth',later);};
 },[pathname]);
 const answer=(value:'accepted'|'rejected')=>{
  try{localStorage.setItem(GA_CHOICE,value);localStorage.setItem(OWN_CHOICE,value);if(value==='rejected')localStorage.removeItem(OWN_DAY);}catch{/* storage blocked: nothing is counted */}
  window.dispatchEvent(new Event('galaxiora:analytics-choice'));window.dispatchEvent(new Event(OWN_EVENT));setOpen(false);
 };
 if(!open)return null;
 return <section className={styles.bar} role="region" aria-label={uk?'Згода на статистику':'Statistics consent'} data-testid="consent-bar">
  <p>{uk?'Можна порахувати ваш візит через Google Analytics? Так ми бачимо, що читають, і пишемо краще. Дані народження не передаються.':'May we count your visit with Google Analytics? It shows us what people read, so we can write better. Birth data is never sent.'} <Link href={(uk?'/uk':'/en')+'/privacy'}>{uk?'Докладніше':'Details'}</Link></p>
  <div><button type="button" onClick={()=>answer('rejected')}>{uk?'Ні, дякую':'No, thanks'}</button><button type="button" onClick={()=>answer('accepted')}>{uk?'Так, можна':'Yes, you may'}</button></div>
 </section>;
}
