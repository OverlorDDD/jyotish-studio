'use client';
/** Site sections in the header. A plain row on wide screens, a panel behind one button on narrow ones.
 * The links are always in the HTML, so search engines and screen readers get the same list. */
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
import {Menu,X} from 'lucide-react';
export default function HeaderNav({locale,children}:{locale:'uk'|'en';children:React.ReactNode}){
 const uk=locale==='uk',pathname=usePathname(),[open,setOpen]=useState(false),[ready,setReady]=useState(false);
 const button=useRef<HTMLButtonElement>(null),nav=useRef<HTMLElement>(null);
 // Until React listens, the button must not promise a menu it cannot open.
 useEffect(()=>setReady(true),[]);
 useEffect(()=>setOpen(false),[pathname]);
 useEffect(()=>{
  if(!open)return;
  // The partner list is drawn outside the header, yet it belongs to this menu.
  const outside=(e:PointerEvent)=>{const to=e.target as Element;if(!nav.current?.contains(to)&&!button.current?.contains(to)&&!to.closest('#gaura-partner-menu'))setOpen(false);};
  const keys=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!document.getElementById('gaura-partner-menu')){setOpen(false);button.current?.focus();}};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',keys);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',keys);};
 },[open]);
 return <>
  <button ref={button} type="button" className="as-menu-button" data-testid="menu-button" disabled={!ready} aria-expanded={open} aria-controls="site-menu"
   aria-label={open?(uk?'Закрити меню':'Close menu'):(uk?'Відкрити меню':'Open menu')} onClick={()=>setOpen(v=>!v)}>{open?<X size={22} aria-hidden="true"/>:<Menu size={22} aria-hidden="true"/>}</button>
  <nav ref={nav} id="site-menu" className="as-main-nav" data-open={open} aria-label={uk?'Основна навігація':'Main navigation'}
   onClick={e=>{if((e.target as Element).closest('a'))setOpen(false);}}>{children}</nav>
 </>;
}
