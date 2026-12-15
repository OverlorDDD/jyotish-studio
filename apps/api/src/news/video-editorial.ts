import {editorialDecision,timeSensitiveTitle,kyivNewsDay,smartEvergreen,type Candidate} from '../news-domain.ts';
import {verifiedEventEnd,NEWS5R_RULESET} from './selection.ts';
const HOUR=3600000;
export const VIDEO_RULESET=NEWS5R_RULESET;
export function videoEditorialActive(key:string,env=process.env){
 return env.NEWS_YOUTUBE_PUBLIC_APPROVED==='1'&&env.NEWS5R_SELECTION_MODE==='active'&&env.NEWS5R_ACCEPTED_VIDEO_RULESET===VIDEO_RULESET&&(env.NEWS5R_APPROVED_VIDEO_KEYS||'').split(',').map(s=>s.trim()).includes(key);
}
export function evaluateVideo(c:Candidate,now:Date,topical:boolean,sourcePrior:boolean){
 const title=c.title.trim(),age=+now-+c.publishedAt;
 const promotion=/\b(?:buy now|discount|coupon|shopping guide|register now|enroll now|sponsored|affiliate|guaranteed (?:healing|wealth)|cures? cancer|book (?:a|your) reading)\b/i.test(title);
 const datedReport=/\b(?:announcement|launch(?:ed|es)?|opening|conference|festival|summit|livestream|live stream|record breaking|award|interview|podcast episode)\b/i.test(title);
 if(!Number.isFinite(age)||age<0||title.length<15||title.length>300||promotion||editorialDecision(title,'')!=='ACCEPT'||(!topical&&!sourcePrior))return {decision:'reject' as const,kind:'unknown',validUntilDay:null};
 if(timeSensitiveTitle(title)){
  const end=verifiedEventEnd(title,c.publishedAt);
  return {decision:!end?'review' as const:end>=kyivNewsDay(+now)?'accept' as const:'reject' as const,kind:'event',validUntilDay:end};
 }
 if(smartEvergreen(c,+now,Infinity)||sourcePrior&&!datedReport)return {decision:'accept' as const,kind:'evergreen',validUntilDay:null};
 if(topical&&age<=7*24*HOUR)return {decision:'accept' as const,kind:'news',validUntilDay:null};
 return {decision:'review' as const,kind:'unknown',validUntilDay:null};
}
export function referenceVerdictVisible(row:{sourceKey:string;editorialRuleset?:string|null;editorialValidUntilDay?:string|null;editorialKind?:string|null;publishedAt?:Date|null},now:Date,env=process.env){
 if(!row.editorialRuleset)return true;
 if(row.editorialRuleset!==VIDEO_RULESET||!videoEditorialActive(row.sourceKey,env)||!row.publishedAt||!Number.isFinite(+row.publishedAt)||+row.publishedAt>+now)return false;
 if(row.editorialKind==='evergreen')return !row.editorialValidUntilDay;
 if(row.editorialKind==='news')return !!row.publishedAt&&+row.publishedAt<=+now&&+now-+row.publishedAt<=7*24*HOUR;
 return row.editorialKind==='event'&&Boolean(row.editorialValidUntilDay&&/^\d{4}-\d{2}-\d{2}$/.test(row.editorialValidUntilDay)&&row.editorialValidUntilDay>=kyivNewsDay(+now));
}
