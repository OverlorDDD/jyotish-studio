'use client';
import {useEffect,type MouseEvent} from 'react';
export default function SkipToContent({children,className}:{children:React.ReactNode;className:string}){
 useEffect(()=>{const restore=()=>{if(location.hash==='#main-content'&&(document.activeElement===document.body||document.activeElement?.classList.contains('as-skip-link'))){document.getElementById('main-content')?.focus({preventScroll:true});}};restore();window.addEventListener('hashchange',restore);return()=>window.removeEventListener('hashchange',restore);},[]);
 function skip(event:MouseEvent<HTMLAnchorElement>){
  const main=document.getElementById('main-content');if(!main)return;
  // Keep the native href for no-JS; explicitly focus once interactive without
  // creating a calculator history entry or relying on browser fragment focus.
  event.preventDefault();
  main.scrollIntoView({block:'start',behavior:'instant'});main.focus({preventScroll:true});requestAnimationFrame(()=>{if(document.activeElement===document.body||document.activeElement===event.currentTarget||document.activeElement?.classList.contains('as-skip-link'))main.focus({preventScroll:true});});
 }
 return <a href="#main-content" className={className} onClick={skip}>{children}</a>;
}
