import {canonicalUrl,editorialDecision,smartNewsTopic,smartEvergreen,timeSensitiveTitle,scdEligibleDate,forecastRangeEnd,kyivNewsDay,type Candidate,type Topic} from '../news-domain.ts';
import {editorialProfile} from './source-profile.ts';
export const NEWS5R_RULESET='news5r-shadow-v1';
export const news5rShadowEnabled=(env=process.env)=>env.NEWS5R_SELECTION_MODE==='shadow';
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
  const end=forecastRangeEnd(title,c.publishedAt);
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
 else if(date==='verified'&&editorial==='ACCEPT'&&topical&&score>=4&&['recent','timeless','current_range','legacy_current_unresolved_end'].includes(temporal))decision='accept';
 // Event with unresolved end is only a shadow recommendation; it is never
 // converted to a permanent published record by this implementation.
 return {decision,topic:topical,contentKind,validUntil,score,evidence:{identity,date,topic,format:promotional?'promotion':editorial==='REVIEW'?'editorial_review':contentKind,rights,temporal}};
}
export type RankedCandidate={urlHash:string;sourceKey:string;publisher:string;publishedAt:Date;assessment:Assessment};
/** Separate selection from assessment. Deduplicate by canonical URL hash;
 * balance topic coverage and publisher variety before filling remaining slots. */
export function selectEditorialCandidates(rows:readonly RankedCandidate[],limit:number,perPublisherTopic=2){
 if(!Number.isInteger(limit)||limit<0||limit>1000||!Number.isInteger(perPublisherTopic)||perPublisherTopic<1)throw Error('Invalid selection bounds');
 const sorted=rows.filter(r=>r.assessment.decision==='accept'&&r.assessment.topic&&Number.isFinite(+r.publishedAt)).sort((a,b)=>b.assessment.score-a.assessment.score||+b.publishedAt-+a.publishedAt||a.urlHash.localeCompare(b.urlHash)||a.sourceKey.localeCompare(b.sourceKey));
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
