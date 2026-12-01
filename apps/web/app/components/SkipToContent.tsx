'use client';
import type {MouseEvent} from 'react';
export default function SkipToContent({children,className}:{children:React.ReactNode;className:string}){
 function skip(event:MouseEvent<HTMLAnchorElement>){
  const main=document.getElementById('main-content');if(!main)return;
  // Keep the native href for no-JS; explicitly focus once interactive without
  // creating a calculator history entry or relying on browser fragment focus.
  event.preventDefault();
  main.focus({preventScroll:true});main.scrollIntoView({block:'start',behavior:'instant'});
 }
 return <a href="#main-content" className={className} onClick={skip}>{children}</a>;
}
