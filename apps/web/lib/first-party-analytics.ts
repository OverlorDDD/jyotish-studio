/** No analytics identifier, raw path, referrer, camera, or account data in payload. */
import {eligiblePublicHtmlSection} from './visitor-analytics-policy.ts';
export const OWN_CHOICE='galaxiora-first-party-choice-v1';
export const OWN_DAY='galaxiora-first-party-day-v1';
export const OWN_EVENT='galaxiora:first-party-choice';
export type OwnMode='off'|'consent'|'anonymous';
export function publicSection(path:string,agent:string){return eligiblePublicHtmlSection(path,{accept:'text/html',agent,purpose:null,routerPrefetch:null,rsc:null,fetchDest:'document'});}
export function ownChoice(){try{return localStorage.getItem(OWN_CHOICE);}catch{return null;}}
/** The owner's own browsers must not look like visitors. '1' excluded, '0' the owner asked to count this one. */
export const OWNER_KEY='galaxiora-owner-browser-v1';
export function ownerBrowser(){try{return localStorage.getItem(OWNER_KEY)==='1';}catch{return false;}}
export function privacySignal(){return navigator.doNotTrack==='1'||(navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl===true;}
export function allowed(mode:OwnMode,choice:string|null,signal:boolean){return !signal&&mode!=='off'&&choice!=='rejected'&&(choice==='accepted'||mode==='anonymous');}
export function currentMode():OwnMode{return process.env.NEXT_PUBLIC_FIRST_PARTY_MODE==='anonymous'?'anonymous':process.env.NEXT_PUBLIC_FIRST_PARTY_MODE==='off'?'off':'consent';}
export function emitOwnTool(metric:'tool_start'|'tool_success'|'tool_failure'|'tool_export_intent',section:'aura'|'yoga'){window.dispatchEvent(new CustomEvent('galaxiora:own-tool',{detail:{metric,section}}));}
export function returnMetric(previous:string|null,today:string){
 if(!previous||!/^\d{4}-\d{2}-\d{2}$/.test(previous))return 'browser_day_first';
 const delta=(Date.parse(today+'T00:00:00Z')-Date.parse(previous+'T00:00:00Z'))/86400000;
 return delta===0?null:delta===1?'browser_day_next':delta>1?'browser_day_return':'browser_day_first';
}

/** Only the coarse previous successful UTC-day lag leaves the browser. */
export function browserDayLag(previous:string|null,today:string){
 if(!previous||!/^\d{4}-\d{2}-\d{2}$/.test(previous))return 'browser_day_lag_00';
 const delta=(Date.parse(today+'T00:00:00Z')-Date.parse(previous+'T00:00:00Z'))/86400000;
 if(!Number.isFinite(delta)||delta<0)return null;
 return delta===0?null:'browser_day_lag_'+String(Math.min(31,delta)).padStart(2,'0');
}

/** Count a visible route opening, not a unique human or a linked session.
 * No referrer, identifier or URL is sent to the collector. */
export function browserFlowMetric(previousPath:string|null,pathname:string,initialDocument:boolean,navigationType:string,referrer:string,origin:string){
 if(previousPath&&previousPath!==pathname)return 'browser_navigation';
 if(!initialDocument||navigationType!=='navigate')return 'browser_other_view';
 if(!referrer)return 'browser_entry';
 try{const u=new URL(referrer);return u.origin!==origin?'browser_entry':u.pathname!==pathname?'browser_navigation':'browser_other_view';}catch{return 'browser_other_view';}
}

/** Coarse source/destination classification only; no URL or referrer is submitted. */
export function newsNavigationMetric(previous:string|null,referrer:string,origin:string,initialDocument:boolean,navigationType:string,destination:string,agent:string){
 let source=previous;
 if(!source&&initialDocument&&navigationType==='navigate'){try{const u=new URL(referrer);if(u.origin===origin)source=u.pathname;}catch{}}
 if(!source||publicSection(source,agent)!=='news'||destination==='news')return null;
 return ['jyotish','panchanga','tarot','aura','yoga','horoscope','eclipses','nakshatra'].includes(destination)?'browser_news_tool':'browser_news_navigation';
}

export const ACADEMY_METRICS=['academy_enroll','academy_lesson_01','academy_lesson_02','academy_lesson_03','academy_lesson_04','academy_lesson_05','academy_exam_pass','academy_exam_fail','academy_certificate_issued','academy_next_level_interest'] as const;
export function emitAcademyMetric(metric:typeof ACADEMY_METRICS[number]){if(ACADEMY_METRICS.includes(metric)&&ownChoice()==='accepted'&&!privacySignal())window.dispatchEvent(new CustomEvent('galaxiora:academy-metric',{detail:metric}));}
