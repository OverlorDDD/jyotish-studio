import {canonicalUrl,editorialDecision,smartNewsTopic,smartEvergreen,timeSensitiveTitle,scdEligibleDate,forecastRangeEnd,explicitEventDay,kyivNewsDay,type Candidate,type Topic} from '../news-domain.ts';
import {editorialProfile} from './source-profile.ts';
export const NEWS5R_RULESET='news5r-shadow-v1';
// No automatic activation from a CI result. Explicit owner acceptance and
// a narrow, independently qualified source list are required.
export function acceptedSourceKeys(env=process.env){
 if(env.NEWS5R_SELECTION_MODE!=='active'||env.NEWS5R_ACCEPTED_RULESET!==NEWS5R_RULESET||env.NEWS_SCD30_ENABLED!=='1')return new Set<string>();
 return new Set((env.NEWS5R_APPROVED_TEXT_KEYS||'').split(',').map(k=>k.trim()).filter(k=>/^[a-z0-9-]{1,100}$/.test(k)));
}
export const news5rShadowEnabled=(env=process.env)=>env.NEWS5R_SELECTION_MODE==='shadow'||acceptedSourceKeys(env).size>0;
const DAY=86400000;
export type Kind='news'|'evergreen'|'event'|'promotion'|'unknown';
export type Decision='accept'|'reject'|'review';
export type Assessment={decision:Decision;topic:Topic|null;contentKind:Kind;validUntil:string|null;score:number;evidence:{identity:string;date:string;topic:string;format:string;rights:string;temporal:string}};
export type EditorialInput=Candidate&{sourceKey:string;feedUrl?:string;rightsAllowed:boolean;identityConfirmed:boolean};
const promo=/\b(?:buy now|discount|coupon|shopping guide|register now|enroll now|limited.time offer|sponsored|affiliate|guaranteed (?:cure|wealth)|cures? cancer)\b/i;
const promoCategory=/\b(?:shopping|shop|products?|sponsored|advertis\w*|affiliate|newsletter|personal update|podcast|press release)\b/i;
const editorialCategory=/\b(?:education|learn\w*|tutorials?|guides?|practice|philosophy|teachings?|techniques?|card meanings?|self.development|meditation|yoga|jyotish|vedic astrology|astrology|astronomy|tarot)\b/i;
const reports=/\b(?:died|obituary|launch(?:ed|es)?|opening|conference|festival|summit|inaugurat\w*|award|won|record|ends after|breaking|announc\w*)\b/i;
const junk=/^\s*[.#][a-z0-9_-]+(?:[–—-][a-z0-9_-]+)*\s*$/i;
/** Resolve only an explicit event end/day or a clearly named annual forecast.
 * A vague transit is never assigned an invented 30-day end. */
export function verifiedEventEnd(title:string,publishedAt:Date):string|null{
 const range=forecastRangeEnd(title,publishedAt);if(range)return range;
 const day=explicitEventDay(title);
 if(day&&/\b(?:today|daily|tomorrow|eclipse|festival|workshop|conference|event|ceremony|ritual|horoscope)\b/i.test(title))return day;
 const annual=title.match(/\b(?:yearly|annual|year)\b.{0,36}\b(20\d{2})\b/i);
 if(annual&&/\b(?:horoscope|forecast|predictions?|tarot|astrology)\b/i.test(title)){
  const y=+annual[1],p=publishedAt.getUTCFullYear();
  if(y>=p-1&&y<=p+1)return annual[1]+'-12-31';
 }
 return null;
}
export function evaluateEditorial(c:EditorialInput,now:number):Assessment{
 const p=editorialProfile(c.sourceKey,c.hint??'self-development');
 const age=now-+c.publishedAt,title=c.title.trim(),categories=(c.categories??[]).join(' ');
 const identity=canonicalUrl(c.url)&&c.identityConfirmed?'verified':'unverified';
 const rights=c.rightsAllowed?'allowed':'blocked';
 const date=!Number.isFinite(age)?'invalid':age<0?'future':c.publishedAccuracy!=='published'?'unverified':'verified';
 const explicit=smartNewsTopic({...c,curatedSource:c.identityConfirmed});
 const editorial=editorialDecision(title,c.description);
 const strongCategory=editorialCategory.test(categories)&&!promoCategory.test(categories);
 const topical=explicit?.primary??(p.trust==='dedicated'||p.trust==='mixed'&&strongCategory?p.topic:null);
 const topic=explicit?'explicit':topical?(strongCategory?'category_and_source':'dedicated_source'):'insufficient';
 const score=(explicit?4:0)+(p.trust==='dedicated'?4:p.trust==='mixed'?1:0)+(strongCategory?3:0);
 const promotional=promo.test(title)||promoCategory.test(categories);
 let contentKind:Kind='unknown',temporal='unresolved',validUntil:string|null=null;
 if(promotional)contentKind='promotion';
 else if(timeSensitiveTitle(title)){
  contentKind='event';
  const end=verifiedEventEnd(title,c.publishedAt);
  // A day range is verified by the existing explicit range parser. Keep day
  // precision; do not invent an instant or a planetary event end date.
  if(end){temporal=end>=kyivNewsDay(now)?'current_range':'expired';validUntil=end;}
  else if(scdEligibleDate({...c,smartDiscovery:true,curatedSource:true},now))temporal='legacy_current_unresolved_end';
  else temporal='needs_event_evidence';
 }else if(date==='verified'){
  if(smartEvergreen({...c,curatedSource:c.identityConfirmed},now,Infinity)||(!reports.test(title)&&p.library&&(p.trust==='dedicated'||strongCategory))) {
   contentKind='evergreen';temporal='timeless';
  }else if(age<=7*DAY){contentKind='news';temporal='recent';}
  else if(reports.test(title)||p.trust==='dedicated'&&!p.library){contentKind='news';temporal='old_news';}
 }
 let decision:Decision='review';
 if(rights==='blocked'||date==='future'||date==='invalid'||identity!=='verified'||title.length<15||title.length>240||junk.test(title)||editorial==='REJECT'||promotional||temporal==='expired'||temporal==='old_news')decision='reject';
 else if(date==='verified'&&editorial==='ACCEPT'&&topical&&score>=4&&['recent','timeless','current_range'].includes(temporal))decision='accept';
 // Unresolved event dates remain review-only, even if the legacy age gate passes.
 return {decision,topic:topical,contentKind,validUntil,score,evidence:{identity,date,topic,format:promotional?'promotion':editorial==='REVIEW'?'editorial_review':contentKind,rights,temporal}};
}
export type RankedCandidate={urlHash:string;sourceKey:string;publisher:string;publishedAt:Date;assessment:Assessment};
/** Separate selection from assessment. Deduplicate by canonical URL hash;
 * balance topic coverage and publisher variety before filling remaining slots. */
export function selectEditorialCandidates(rows:readonly RankedCandidate[],limit:number,perPublisherTopic=2){
 if(!Number.isInteger(limit)||limit<0||limit>1000||!Number.isInteger(perPublisherTopic)||perPublisherTopic<1)throw Error('Invalid selection bounds');
 const sorted=rows.filter(r=>r.assessment.decision==='accept'&&r.assessment.topic&&Number.isFinite(+r.publishedAt)).sort((a,b)=>Number(b.assessment.contentKind!=='evergreen')-Number(a.assessment.contentKind!=='evergreen')||b.assessment.score-a.assessment.score||+b.publishedAt-+a.publishedAt||a.urlHash.localeCompare(b.urlHash)||a.sourceKey.localeCompare(b.sourceKey));
 const buckets=new Map<Topic,RankedCandidate[]>(),seen=new Set<string>(),counts=new Map<string,number>(),out:RankedCandidate[]=[];
 for(const r of sorted){const t=r.assessment.topic!;const b=buckets.get(t)??[];b.push(r);buckets.set(t,b);}
 while(out.length<limit&&[...buckets.values()].some(b=>b.length)){
  for(const [topic,b] of buckets){
   while(b.length&&out.length<limit){const r=b.shift()!,key=topic+'|'+r.publisher.toLowerCase();
    if(seen.has(r.urlHash)||(counts.get(key)??0)>=perPublisherTopic)continue;
    seen.add(r.urlHash);counts.set(key,(counts.get(key)??0)+1);out.push(r);break;
   }
  }
 }
 return out;
}
