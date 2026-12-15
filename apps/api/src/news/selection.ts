import {RULESET as SEMANTIC_RULESET} from './semantic-taxonomy.mjs';
import {canonicalUrl,editorialDecision,smartEvergreen,timeSensitiveTitle,scdEligibleDate,forecastRangeEnd,explicitEventDay,kyivNewsDay,isCompletedSkyReport,type Candidate,type Topic} from '../news-domain.ts';
import {editorialProfile} from './source-profile.ts';
import {routeEditorialTopic} from './topic-routing.ts';
export const NEWS5R_RULESET='news5r-shadow-v2.3';
// No automatic activation from a CI result. Explicit owner acceptance and
// a narrow, independently qualified source list are required.
export function acceptedSourceKeys(env=process.env){
 if(env.NEWS5R_SELECTION_MODE!=='active'||env.NEWS5R_ACCEPTED_RULESET!==NEWS5R_RULESET||env.NEWS_SCD30_ENABLED!=='1')return new Set<string>();
 return new Set((env.NEWS5R_APPROVED_TEXT_KEYS||'').split(',').map(k=>k.trim()).filter(k=>/^[a-z0-9-]{1,100}$/.test(k)));
}
/** V3 authorization is separate from V2; merely changing a ruleset cannot activate it. */
export function acceptedSemanticSourceKeys(env=process.env){
 if(env.NEWS5R_SELECTION_MODE!=='active'||env.NEWS5R_ACCEPTED_RULESET!==SEMANTIC_RULESET||env.NEWS5R_V3_PUBLICATION_APPROVED!=='1'||env.NEWS_TRANSLATION_PROVIDER!=='azure'||env.NEWS_TRANSLATION_ENABLED==='0'||env.NEWS_TRANSLATION_HEADLINES_APPROVED!=='1'||(env.NEWS_TRANSLATION_CONTENT_SCOPE||'headlines')!=='headlines'||env.NEWS5R_V3_PARALLEL_ENABLED!=='1'||env.NEWS_SCD30_ENABLED!=='1')return new Set<string>();
 return new Set((env.NEWS5R_APPROVED_TEXT_KEYS||'').split(',').map(k=>k.trim()).filter(k=>/^[a-z0-9-]{1,100}$/.test(k)));
}
export const news5rShadowEnabled=(env=process.env)=>env.NEWS5R_SELECTION_MODE==='shadow'||acceptedSourceKeys(env).size>0||acceptedSemanticSourceKeys(env).size>0;
const DAY=86400000;
export type Kind='news'|'evergreen'|'event'|'promotion'|'unknown';
export type Decision='accept'|'reject'|'review';
export type Assessment={decision:Decision;topic:Topic|null;contentKind:Kind;validUntil:string|null;score:number;evidence:{identity:string;date:string;topic:string;format:string;rights:string;temporal:string;matchedTopics?:Topic[]}};
export type EditorialInput=Candidate&{sourceKey:string;feedUrl?:string;rightsAllowed:boolean;identityConfirmed:boolean};
const promo=/\b(?:buy now|discount|coupon|shopping guide|register now|enroll now|limited.time offer|sponsored|affiliate|guaranteed (?:cure|wealth)|cures? cancer)\b/i;
// Podcast, press release, newsletter and product *reviews* are formats, not ads.
const promoCategory=/^(?:shopping|shop|products?|sponsored(?: content)?|advertisements?|affiliate(?: links)?)$/i;
const navigation=/^(?:(?:daily|weekly|monthly|yearly) (?:individual sign|sign pages?|zodiac sign selector)|(?:all|individual) zodiac signs|(?:home|blog|articles|read more|contact us|subscribe|newsletter|about us|letters to (?:the )?editors?|we(?:['’]d| would) love to (?:speak to|hear from) you))\s*[.!?:–-]*$/i;
const commercialTitle=/\b(?:book (?:your|a) (?:reading|consultation)|sale ends|special offer|shop now|sign up for|join (?:our|us for|the upcoming)|teacher training (?:registration|starts|in)|course enrollment|tickets available|affiliate links?|gift guide|give (?:the|a) gift of|unlimited (?:yoga )?passes|class passes|early.bird (?:pricing|offer|registration))\b/i;
const timedArchive=/\b(?:webinar|workshop|retreat|registration|livestream|live stream|conference|summit|horoscopes?|forecast|predictions?|rashifal|this (?:week|month|year)|next (?:week|month|year)|today|tomorrow|yesterday)\b/i;
const clearPractice=/\b(?:how to|meaning|symbolism|guide|practice|philosophy|techniques?|exercises?|postures?|poses?|breathing|chanting|teachings?|scriptures?|meditation|reflection|personal growth|wisdom)\b/i;
const unrelated=/\b(?:sports betting|casino|cryptocurrency trading|celebrity gossip|football scores|stock picks|real estate listings|job vacancies)\b/i;
const reports=/\b(?:died|obituary|launch(?:ed|es)?|opening|conference|festival|summit|inaugurat\w*|award|won|record|ends after|breaking|announc\w*)\b/i;
const junk=/^\s*[.#][a-z0-9_-]+(?:[–—-][a-z0-9_-]+)*\s*$/i;
/** Resolve only an explicit event end/day or a clearly named annual forecast.
 * A vague transit is never assigned an invented 30-day end. */
export function verifiedEventEnd(title:string,publishedAt:Date):string|null{
 const range=forecastRangeEnd(title,publishedAt);if(range)return range;
 const day=explicitEventDay(title);
 if(day&&/\b(?:today|daily|tomorrow|eclipse|festival|workshop|conference|event|ceremony|ritual|horoscope)\b/i.test(title))return day;
 // A named monthly horoscope is valid through its explicit month.
 const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
 const names=months.join('|');
 const monthly=title.match(new RegExp('^(?:your\\s+)?('+names+')\\s+(20\\d{2})\\s+(?:monthly\\s+)?(?:horoscopes?|forecast)\\b','i'))??
  title.match(new RegExp('^(?:your\\s+)?monthly\\s+(?:horoscopes?|forecast)\\s+(?:for\\s+)?('+names+')\\s+(20\\d{2})\\b','i'));
 if(monthly){
  const month=months.indexOf(monthly[1].toLowerCase()),year=Number(monthly[2]),start=new Date(Date.UTC(year,month,1));
  if(Math.abs(+start-+publishedAt)<=62*DAY)return new Date(Date.UTC(year,month+1,0)).toISOString().slice(0,10);
 }
 const annual=title.match(/\b(?:yearly|annual|year)\b.{0,36}\b(20\d{2})\b/i);
 if(annual&&/\b(?:horoscope|forecast|predictions?|tarot|astrology)\b/i.test(title)){
  const y=+annual[1],p=publishedAt.getUTCFullYear();
  if(y>=p-1&&y<=p+1)return annual[1]+'-12-31';
 }
 return null;
}
/** A reusable named-phase spread is not a prediction about a dated lunation.
 * Require a publisher taxonomy signal and a narrow, date-free method title;
 * never generalize this exception to horoscope/transit articles. */
function recurringTarotPractice(title:string,categories:readonly string[]){
 return categories.some(c=>/^(?:tarot spreads?|astrological tarot spreads?)$/i.test(c.trim()))&&
 /^(?:full|new)\s+moon\s+in\s+(?:aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)\s+tarot\s+spread[.!]?$/i.test(title);
}
export function evaluateEditorial(c:EditorialInput,now:number):Assessment{
 const p=editorialProfile(c.sourceKey,c.hint??'self-development');
 const age=now-+c.publishedAt,title=c.title.trim(),categories=c.categories??[];
 const identity=canonicalUrl(c.url)&&c.identityConfirmed?'verified':'unverified';
 const rights=c.rightsAllowed?'allowed':'blocked';
 const date=!Number.isFinite(age)?'invalid':age<0?'future':c.publishedAccuracy!=='published'?'unverified':'verified';
 const routed=routeEditorialTopic(c);
 const editorial=editorialDecision(title,c.description);
 const topical=routed.topic,topic=routed.evidence,score=routed.score;
 const commercialCategory=categories.some(x=>promoCategory.test(x.trim()));
 const promotional=promo.test(title)||commercialTitle.test(title)||/\bintroducing\b.{0,130}\bcertification program\b/i.test(title)||(commercialCategory&&(!clearPractice.test(title)||!topical));
 const descriptiveDate=Number.isFinite(age)&&age>=0;
 const publicationDay=descriptiveDate?kyivNewsDay(+c.publishedAt):'';
 const today=kyivNewsDay(now);
 let contentKind:Kind='unknown',temporal='unresolved',validUntil:string|null=null;
 if(promotional)contentKind='promotion';
 else if(date==='verified'&&c.identityConfirmed&&topical==='tarot'&&recurringTarotPractice(title,categories)){contentKind='evergreen';temporal='timeless';}
 else if(timeSensitiveTitle(title)&&!isCompletedSkyReport({...c,curatedSource:c.identityConfirmed})){
  contentKind='event';
  const end=verifiedEventEnd(title,c.publishedAt);
  // A day range is verified by the existing explicit range parser. Keep day
  // precision; do not invent an instant or a planetary event end date.
  if(end){temporal=end>=kyivNewsDay(now)?'current_range':'expired';validUntil=end;}
  // An undated recurring forecast is eligible on its publication day only.
  // This is a display deadline, not a claim about an astronomical event's end.
  else if(date==='verified'&&publicationDay===today&&!/\b(?:20\d{2}|january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(title)&&/\b(?:daily|weekly|today)\s+horoscopes?\b|\b(?:daily|weekly)\s+forecast\b|\bhoroscopes?: today\b/i.test(title)&&scdEligibleDate({...c,archiveOnly:false,smartDiscovery:true,curatedSource:true},now)){
   temporal='publication_day_window';validUntil=publicationDay;
  }
  else if(scdEligibleDate({...c,smartDiscovery:true,curatedSource:true},now))temporal='legacy_current_unresolved_end';
  else temporal='needs_event_evidence';
 }else if(date==='verified'){
  // A specialist library may use evocative titles without a keyword. Still
  // distinguish old dated reporting/announcements from reusable articles.
  const reusable=!reports.test(title)&&!timedArchive.test(title)&&!timedArchive.test(c.description??'')&&!isCompletedSkyReport({...c,curatedSource:c.identityConfirmed});
  if(smartEvergreen({...c,curatedSource:c.identityConfirmed},now,Infinity)||(reusable&&topical&&(p.library&&(p.trust==='dedicated'||topic==='publisher_category'||topic==='explicit')||topic==='publisher_category'&&clearPractice.test(title)))) {
   contentKind='evergreen';temporal='timeless';
  }else if(age<=7*DAY){contentKind='news';temporal='recent';}
  else if(reports.test(title)||p.trust==='dedicated'&&!p.library){contentKind='news';temporal='old_news';}
 }
 let decision:Decision='review';
 if(rights==='blocked'||date==='future'||date==='invalid'||identity!=='verified'||title.length<15||title.length>240||junk.test(title)||navigation.test(title)||unrelated.test(title)||editorial==='REJECT'||promotional||temporal==='expired'||temporal==='old_news')decision='reject';
 else if(date==='verified'&&editorial==='ACCEPT'&&topical&&score>=4&&['recent','timeless','current_range','publication_day_window'].includes(temporal))decision='accept';
 // Unresolved event dates remain review-only, even if the legacy age gate passes.
 return {decision,topic:topical,contentKind,validUntil,score,evidence:{identity,date,topic,format:promotional?'promotion':editorial==='REVIEW'?'editorial_review':contentKind,rights,temporal,matchedTopics:routed.matched}};
}
export type RankedCandidate={urlHash:string;sourceKey:string;publisher:string;publishedAt:Date;assessment:Assessment};
/** Separate selection from assessment. Deduplicate by canonical URL hash;
 * balance topic coverage and publisher variety before filling remaining slots. */
export function selectEditorialCandidates(rows:readonly RankedCandidate[],limit:number,perPublisherTopic=2,now=Date.now()){
 if(!Number.isInteger(limit)||limit<0||limit>1000||!Number.isInteger(perPublisherTopic)||perPublisherTopic<1)throw Error('Invalid selection bounds');
 const sorted=rows.filter(r=>r.assessment.decision==='accept'&&r.assessment.topic&&Number.isFinite(+r.publishedAt)).sort((a,b)=>Number(+b.publishedAt<=now&&now-+b.publishedAt<=DAY)-Number(+a.publishedAt<=now&&now-+a.publishedAt<=DAY)||Number(b.assessment.contentKind!=='evergreen')-Number(a.assessment.contentKind!=='evergreen')||b.assessment.score-a.assessment.score||+b.publishedAt-+a.publishedAt||a.urlHash.localeCompare(b.urlHash)||a.sourceKey.localeCompare(b.sourceKey));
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
