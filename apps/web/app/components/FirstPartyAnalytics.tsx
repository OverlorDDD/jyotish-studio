'use client';
import {useEffect,useRef} from 'react';
import {usePathname} from 'next/navigation';
import {allowed,ownerBrowser,ownChoice,privacySignal,publicSection,browserDayLag,browserFlowMetric,newsNavigationMetric,OWN_DAY,OWN_EVENT,ACADEMY_METRICS,type OwnMode} from '../../lib/first-party-analytics';
const eventMap:Record<string,string>={public_tool_started:'tool_start',public_tool_completed:'tool_success',public_tool_failed:'tool_failure',public_tool_auth_required:'tool_auth_required'};
async function send(section:string,metric:string,mode:OwnMode){
 const choice=ownChoice();if(ownerBrowser()||!allowed(mode,choice,privacySignal()))return false;
 if(metric.startsWith('browser_day_')&&choice!=='accepted')return false;
 try{
  const response=await fetch('/api/analytics/event',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',keepalive:true,
   headers:{'Content-Type':'application/json'},body:JSON.stringify({section,metric,consented:choice==='accepted'})});
  return response.status===204;
 }catch{return false;}
}
export default function FirstPartyAnalytics({mode}:{mode:OwnMode}){
 const pathname=usePathname(),last=useRef<string|null>(null),interaction=useRef<string|null>(null),dayPending=useRef(false),initialPath=useRef(pathname),initialCounted=useRef(false);
 useEffect(()=>{
  if(mode==='off'||!pathname)return;
  const section=publicSection(pathname,navigator.userAgent);
  if(!section){last.current=null;interaction.current=null;return;}
  let live=true;
  const day=async()=>{
   if(dayPending.current||ownChoice()!=='accepted'||privacySignal())return;
   dayPending.current=true;
   const count=async()=>{if(!live||ownChoice()!=='accepted'||privacySignal())return;const today=new Date().toISOString().slice(0,10);
    try{const metric=browserDayLag(localStorage.getItem(OWN_DAY),today);if(metric&&await send('home',metric,mode)&&ownChoice()==='accepted')localStorage.setItem(OWN_DAY,today);}catch{}
   };
   try{if(navigator.locks)await navigator.locks.request('galaxiora-analytics-day',count);}catch{}finally{dayPending.current=false;}
  };
  const view=()=>{if(!live||document.visibilityState!=='visible'||!document.getElementById('main-content')||!allowed(mode,ownChoice(),privacySignal()))return;
   if(last.current!==pathname){const previous=last.current;const first=!initialCounted.current&&initialPath.current===pathname;initialCounted.current=true;last.current=pathname;interaction.current=null;const nav=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;const flow=browserFlowMetric(previous,pathname,first,nav?.type||'',document.referrer,location.origin);void send(section,'browser_view',mode);void send(section,flow,mode);const news=flow==='browser_navigation'?newsNavigationMetric(previous,document.referrer,location.origin,first,nav?.type||'',section,navigator.userAgent):null;if(news)void send('news',news,mode);}
   void day();
  };
  const pageShow=(e:PageTransitionEvent)=>{if(e.persisted){last.current=null;view();}};
  const touch=(e:Event)=>{if(!e.isTrusted||document.hidden||interaction.current===pathname||last.current!==pathname||!allowed(mode,ownChoice(),privacySignal()))return;interaction.current=pathname;void send(section,'browser_interaction',mode);};
  const growth=(e:Event)=>{const d=(e as CustomEvent).detail,m=eventMap[d?.name];if(m&&d?.tool===section&&['jyotish','panchanga','tarot'].includes(section))void send(section,m,mode);};
  const own=(e:Event)=>{const d=(e as CustomEvent).detail;if(d?.section===section&&['aura','yoga'].includes(section)&&['tool_start','tool_success','tool_failure','tool_export_intent'].includes(d?.metric))void send(section,d.metric,mode);};
  const academy=(e:Event)=>{const metric=(e as CustomEvent).detail;if(section==='academy'&&ownChoice()==='accepted'&&(ACADEMY_METRICS as readonly string[]).includes(metric))void send('academy',metric,mode);};
  const click=(e:MouseEvent)=>{if(!e.isTrusted||document.hidden||!(e.target instanceof Element))return;const a=e.target.closest('a[href]');if(!(a instanceof HTMLAnchorElement)||a.origin!==location.origin||a.pathname===pathname)return;if(publicSection(a.pathname,navigator.userAgent))void send(section,'browser_internal_click',mode);};
  view();window.addEventListener('pageshow',pageShow);document.addEventListener('visibilitychange',view);window.addEventListener(OWN_EVENT,view);window.addEventListener('storage',view);
  document.addEventListener('pointerdown',touch,{passive:true});document.addEventListener('keydown',touch);document.addEventListener('click',click);
  window.addEventListener('galaxiora:growth',growth);window.addEventListener('galaxiora:own-tool',own);window.addEventListener('galaxiora:academy-metric',academy);
  return()=>{live=false;window.removeEventListener('pageshow',pageShow);document.removeEventListener('visibilitychange',view);window.removeEventListener(OWN_EVENT,view);window.removeEventListener('storage',view);document.removeEventListener('pointerdown',touch);document.removeEventListener('keydown',touch);document.removeEventListener('click',click);window.removeEventListener('galaxiora:growth',growth);window.removeEventListener('galaxiora:own-tool',own);window.removeEventListener('galaxiora:academy-metric',academy);};
 },[pathname,mode]);
 return null;
}
