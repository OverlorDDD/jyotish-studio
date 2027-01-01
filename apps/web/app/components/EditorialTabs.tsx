'use client';
/** One editor page with two rooms: materials and news. Each opens only to those who may work there. */
import {useEffect,useState} from 'react';
import {readApiJson} from '../../lib/api-response';
import type {PortalLocale} from '../../lib/brand';
import EditorialWorkspace from './EditorialWorkspace';
import NewsDesk from './NewsDesk';
type Me={news:'ADMIN'|'EDITOR'|null;materials:boolean};
const ask=<T,>(path:string)=>fetch(path,{credentials:'same-origin',cache:'no-store'}).then(r=>readApiJson<T>(r));
export default function EditorialTabs({locale}:{locale:PortalLocale}){
 const uk=locale==='uk',[me,setMe]=useState<Me|null>(null),[room,setRoom]=useState<'materials'|'news'>('materials');
 useEffect(()=>{let alive=true;
  Promise.all([ask<{role:Me['news']}>('/api/v1/news-desk/me').catch(()=>({role:null})),ask<{role:string|null}>('/api/v1/editorial/me').catch(()=>({role:null}))]).then(([n,m])=>{
   if(!alive)return;setMe({news:n.role,materials:!!m.role});
   if(n.role&&(!m.role||window.location.hash==='#news'))setRoom('news');
  });
  return()=>{alive=false};
 },[]);
 const go=(next:'materials'|'news')=>{setRoom(next);window.history.replaceState(null,'',next==='news'?'#news':window.location.pathname);};
 return <>
  {me?.news&&me.materials&&<div className="as-editorial-actions" role="group" aria-label={uk?'Розділ':'Section'}>
   <button type="button" aria-pressed={room==='materials'} onClick={()=>go('materials')}>{uk?'Статті та практики':'Articles and practices'}</button>
   <button type="button" aria-pressed={room==='news'} onClick={()=>go('news')}>{uk?'Новини':'News'}</button></div>}
  {me?.news&&<div hidden={room!=='news'}><NewsDesk locale={locale} role={me.news}/></div>}
  <div hidden={room!=='materials'}><EditorialWorkspace locale={locale}/></div>
 </>;
}
