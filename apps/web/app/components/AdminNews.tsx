'use client';
import {useEffect,useState} from 'react';
import {readApiJson} from '../../lib/api-response';
import type {GoogleData,VisitorTraffic} from '../../lib/admin-analytics';
import NewsDiagnostics from './NewsDiagnostics';
/** Loads the two reports that the news diagnostics compares; the diagnostics itself is unchanged. */
export default function AdminNews({locale}:{locale:'uk'|'en'}){
 const [google,setGoogle]=useState<GoogleData|null>(null),[own,setOwn]=useState<VisitorTraffic|null>(null);
 useEffect(()=>{const c=new AbortController(),get=<T,>(path:string,save:(v:T)=>void)=>fetch('/api/v1/admin/traffic/'+path+'?days=7',{cache:'no-store',credentials:'same-origin',signal:c.signal}).then(r=>readApiJson<T>(r)).then(save).catch(()=>{});
  void get<GoogleData>('growth-performance',setGoogle);void get<VisitorTraffic>('visitor-analytics',setOwn);return()=>c.abort();},[]);
 return <NewsDiagnostics locale={locale} search={google?.gsc.news} days={7} newsFlow={own?.observatory?.totals}/>;
}
