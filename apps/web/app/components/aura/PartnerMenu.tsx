'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import styles from './PartnerMenu.module.css';
export default function PartnerMenu({locale,academy=false}:{locale:'uk'|'en';academy?:boolean}){
 const [open,setOpen]=useState(false),[position,setPosition]=useState({left:12,top:80});const button=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);const uk=locale==='uk';
 const clear=()=>{if(timer.current){clearTimeout(timer.current);timer.current=null;}};
 const place=()=>{const r=button.current?.getBoundingClientRect();if(r)setPosition({left:Math.max(12,Math.min(r.left,window.innerWidth-292)),top:r.bottom+5});};
 const show=()=>{clear();place();setOpen(true);};const defer=()=>{clear();timer.current=setTimeout(()=>setOpen(false),180);};
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 // The list opens without a new build, so ask once when the menu is first used.
 const [experts,setExperts]=useState(false),asked=useRef(false);
 useEffect(()=>{if(!open||asked.current)return;asked.current=true;fetch('/api/v1/experts/menu',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).then((d:{open?:boolean}|null)=>setExperts(d?.open===true)).catch(()=>{});},[open]);
 useEffect(()=>{if(!open)return;const outside=(e:PointerEvent)=>{const n=e.target as Node;if(!button.current?.contains(n)&&!panel.current?.contains(n))setOpen(false);};const keys=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);button.current?.focus();}};window.addEventListener('pointerdown',outside);window.addEventListener('keydown',keys);window.addEventListener('resize',place);window.addEventListener('scroll',place,true);return()=>{window.removeEventListener('pointerdown',outside);window.removeEventListener('keydown',keys);window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};},[open]);
 return <div className={styles.wrap}><button ref={button} type="button" className={styles.trigger} aria-expanded={open} aria-controls="gaura-partner-menu" onPointerEnter={e=>{if(e.pointerType==='mouse')show();}} onPointerLeave={e=>{if(e.pointerType==='mouse')defer();}} onClick={()=>show()} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();show();requestAnimationFrame(()=>panel.current?.querySelector('a')?.focus());}}}>{uk?'Партнери':'Partners'} <svg className={styles.chevron} width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" focusable="false"><path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
 {open&&createPortal(<div id="gaura-partner-menu" ref={panel} className={styles.panel} style={position} onPointerEnter={clear} onPointerLeave={e=>{if(e.pointerType==='mouse')defer();}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)&&e.relatedTarget!==button.current)setOpen(false);}}>{experts&&<a href={'/'+locale+'/experts'}>{uk?'Наші експерти':'Our experts'} <small>{uk?'Астрологи й консультації':'Astrologers and consultations'}</small></a>}{academy&&<a href={'/'+locale+'/academy'}>Galaxiora Academy <small>{uk?'Навчальні курси':'Learning courses'}</small></a>}<a href={'/'+locale+'/aura'}>GalaxiAura <small>Javier Scavino · El Holístico</small></a><a href={'/'+locale+'/partners'}>{uk?'Усі партнери':'All partners'}</a><a href={'/'+locale+'/partners#contact'}>{uk?'Стати партнером':'Become a partner'}</a></div>,document.body)}
 </div>;
}
