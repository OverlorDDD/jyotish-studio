'use client';
import type {MouseEvent} from 'react';

export default function SkipToMain({locale}:{locale:'uk'|'en'}){
 function activate(event:MouseEvent<HTMLAnchorElement>){
  // Keep ordinary browser behavior for modified clicks and missing targets.
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const main=document.getElementById('main-content');
  if(!main)return;
  // Moving focus does not need a hash/history transition. In particular, do
  // not create a new calculator entry or trigger its popstate handler.
  event.preventDefault();
  main.focus({preventScroll:true});
  main.scrollIntoView({block:'start',behavior:'instant'});
 }
 // Native anchor remains available without JavaScript and before hydration.
 return <a href="#main-content" className="as-skip-link" onClick={activate}>{locale==='uk'?'Перейти до вмісту':'Skip to main content'}</a>;
}
