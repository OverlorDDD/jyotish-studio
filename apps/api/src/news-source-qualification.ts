/** SCD 2.1 candidate qualification. Deterministic, no article-body fetch or write. */
import {canonicalUrl,classifyWithReason,editorialDecision,parseXml,smartNewsTopic,smartEvergreen,TOPICS,type Topic,type Candidate} from './news-domain.ts';
export type FeedCandidate={key:string;topic:Topic;url:string;publisher:string;provenance:string};
const DAY=86400000;
export function assessSourceFeed(source:FeedCandidate,xml:string,now=Date.now(),mode:'original-probe'|'metadata-only'='original-probe'){
 const items=parseXml(xml,source.publisher),seen=new Set<string>(),confirmed:Date[]=[];
 const actual:Record<string,number>={},historical7d:Record<string,number>={},historical30d:Record<string,number>={},reasons:Record<string,number>={};
 const add=(map:Record<string,number>,key:string)=>{map[key]=(map[key]??0)+1;};
 let eligibleNow=0,fresh24h=0,evergreenNow=0,duplicates=0,observed=0,future=0;
 for(const item of items){
  const url=canonicalUrl(item.url);
  if(!url){add(reasons,'invalid_url');continue;}
  if(seen.has(url)){duplicates++;continue;}seen.add(url);
  const age=now-item.publishedAt.getTime();
  if(age<0){future++;add(reasons,'future_date');continue;}
  if(item.publishedAccuracy==='published')confirmed.push(item.publishedAt);else observed++;
  const candidate={...item,hint:source.topic,smartDiscovery:true,curatedSource:true,allowEvergreenArchive:true,allowSnippet:false};
  // Historical potential is title/topic/editorial evidence only: NOT a replay of
  // current freshness rules and NOT an estimate of missing items beyond this feed.
  if(item.publishedAccuracy==='published'&&item.title.length>=15&&item.title.length<=240&&editorialDecision(item.title,item.description)==='ACCEPT'){
   const topic=smartNewsTopic(candidate)?.primary;
   // The original A/B probe used descriptions. New metadata-only admissions
   // need independent title evidence and an attributable same-host article.
   const stripped={...candidate,description:undefined,imageUrl:undefined,imageCredit:undefined,imageLicense:undefined};
   const historicalAllowed=mode==='original-probe'||(samePublisherHost(url,source.url)&&editorialDecision(item.title,'')==='ACCEPT'&&smartNewsTopic(stripped)?.primary===topic);
   if(topic&&historicalAllowed){if(age<=7*DAY)add(historical7d,topic);if(age<=30*DAY)add(historical30d,topic);}
  }
  const decision=mode==='metadata-only'?classifyMetadataOnly(candidate,source.url,now):classifyWithReason(candidate,now);
  if(!decision.article){add(reasons,decision.reason);continue;}
  eligibleNow++;
  if(item.publishedAccuracy==='published'&&age<=DAY){fresh24h++;add(actual,decision.article.topic);}
  if(age>DAY&&smartEvergreen(mode==='metadata-only'?{...candidate,description:undefined}:candidate,now))evergreenNow++;
 }
 const dates=confirmed.map(d=>d.getTime()).sort((a,b)=>a-b);
 return {key:source.key,topic:source.topic,publisher:source.publisher,url:source.url,
  parsed:items.length,unique:seen.size,confirmed:confirmed.length,observed,future,duplicates,
  eligibleNow,fresh24h,evergreenNow,fresh24hByActualTopic:actual,potential7dByActualTopic:historical7d,potential30dByActualTopic:historical30d,
  oldestConfirmed:dates.length?new Date(dates[0]).toISOString():null,latestConfirmed:dates.length?new Date(dates.at(-1)!).toISOString():null,
  qualificationMode:mode,parsedCap:100,historyScope:'lower-bound within returned feed; potential is title/topic/editorial evidence, not historical ingestion or full archive',reasons};
}
export function validateCandidateRegistry(input:unknown):FeedCandidate[]{
 if(!Array.isArray(input)||input.length>300)throw Error('candidate registry exceeds limit');
 const keys=new Set<string>(),hosts=new Set<string>();
 return input.map(x=>{
  if(!x||typeof x!=='object'||!/^scd21-[a-z0-9-]{1,90}$/.test(x.key)||!TOPICS.includes(x.topic)||typeof x.url!=='string'||x.url.length>500||typeof x.publisher!=='string'||typeof x.provenance!=='string')throw Error('invalid candidate');
  const u=new URL(x.url),h=u.hostname.toLowerCase().replace(/^www\./,'');
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname)||h!==x.publisher||keys.has(x.key)||hosts.has(h))throw Error('invalid or duplicate candidate host/key');
  keys.add(x.key);hosts.add(h);return {key:x.key,topic:x.topic,url:u.href,publisher:h,provenance:x.provenance};
 });
}

/** Admission contract for a new metadata-only publisher. Use the incoming
 * description only to reject unsafe/promotional/mismatched content, never as
 * proof that the resulting title-only public card is on-topic. Same-host
 * articles only; redirects of the feed itself are validated separately. */
function samePublisherHost(articleUrl:string,feedUrl:string){
 const host=(value:string)=>new URL(value).hostname.toLowerCase().replace(/^www\./,'');
 return host(articleUrl)===host(feedUrl);
}
export function classifyMetadataOnly(candidate:Candidate,feedUrl:string,now=Date.now(),documentedArticleOrigins:readonly string[]=[]){
 const rejected=classifyWithReason(candidate,now);
 if(!rejected.article)return rejected;
 const articleOrigin=new URL(rejected.article.url).origin;
 if(!samePublisherHost(rejected.article.url,feedUrl)&&!documentedArticleOrigins.includes(articleOrigin))return {article:null,reason:'metadata_cross_publisher'};
 const safe=classifyWithReason({...candidate,description:undefined,imageUrl:undefined,imageCredit:undefined,imageLicense:undefined,allowSnippet:false},now);
 if(!safe.article||safe.article.topic!==rejected.article.topic)return {article:null,reason:'metadata_title_insufficient'};
 return safe;
}
