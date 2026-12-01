'use client';
import {useRef,useState} from 'react';
import styles from './PartnerMenu.module.css';
export default function PartnerMenu({locale}:{locale:'uk'|'en'}){
 const [open,setOpen]=useState(false);const button=useRef<HTMLButtonElement>(null);const uk=locale==='uk';
 return <div className={styles.wrap} onPointerEnter={e=>{if(e.pointerType==='mouse')setOpen(true);}} onPointerLeave={e=>{if(e.pointerType==='mouse')setOpen(false);}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}} onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);button.current?.focus();}}}>
 <button ref={button} type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{uk?'Партнери':'Partners'} ▾</button>
 {open&&<div className={styles.panel}><a href={'/'+locale+'/aura'}>GalaxiAura <small>Javier Scavino · El Holístico</small></a><a href={'/'+locale+'/partners'}>{uk?'Усі партнери':'All partners'}</a><a href={'/'+locale+'/partners#contact'}>{uk?'Стати партнером':'Become a partner'}</a></div>}
 </div>;
}
