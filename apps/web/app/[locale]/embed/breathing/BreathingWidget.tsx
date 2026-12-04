'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {PortalLocale} from '../../../../lib/brand';
import YogaBreathSession from '../../../components/YogaBreathSession';
import styles from './BreathingWidget.module.css';

export default function BreathingWidget({locale}:{locale:PortalLocale}){
 const [ready,setReady]=useState(false);
 const subscriber=useRef<string|null>(null);
 useEffect(()=>{
  setReady(true);
  if(window.parent===window)return;
  function onMessage(event:MessageEvent){
   if(event.source!==window.parent || event.data?.version!==1)return;
   if(!['galaxiora.breathing.subscribe','galaxiora.breathing.unsubscribe'].includes(event.data.type))return;
   let origin:URL;
   try{origin=new URL(event.origin);}catch{return;}
   const local=origin.protocol==='http:'&&['localhost','127.0.0.1'].includes(origin.hostname);
   if(origin.protocol!=='https:'&&!local)return;
   subscriber.current=event.data.type==='galaxiora.breathing.subscribe'?event.origin:null;
   if(subscriber.current)window.parent.postMessage({type:'galaxiora.breathing.subscribed',version:1},subscriber.current);
  }
  window.addEventListener('message',onMessage);
  return ()=>{subscriber.current=null;window.removeEventListener('message',onMessage);};
 },[]);
 const notify=useCallback((action:'start'|'complete'|'open')=>{
  if(subscriber.current)window.parent.postMessage({type:'galaxiora.breathing.event',version:1,action},subscriber.current);
 },[]);
 return <main className={styles.widget}>
  <fieldset className={styles.controls} disabled={!ready} aria-busy={!ready}>
   <YogaBreathSession locale={locale} embedded onWidgetAction={notify}/>
  </fieldset>
  <a className={styles.source} href={'/'+locale+'/yoga?utm_source=galaxiora_widget&utm_medium=referral&utm_campaign=breathing'}
   target="_blank" rel="noopener noreferrer" onClick={()=>notify('open')}>{locale==='uk'?'Відкрити у Galaxiora':'Open in Galaxiora'} <span aria-hidden="true">↗</span></a>
 </main>;
}
