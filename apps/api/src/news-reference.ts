/** Independent, link-only reference lanes. Never write NewsArticle or call NMT.
 * Official documented endpoints only. Original titles stay unmodified.
 * Research dates have day precision and are not rolling-24h timestamps. */
import {createHash,randomUUID} from 'node:crypto';
import type {PrismaService} from './prisma.ts';
import {TOPICS,cleanDescription,editorialDecision,smartNewsTopic,smartEvergreen,timeSensitiveTitle,scdEligibleDate,kyivNewsDay,type Topic} from './news-domain.ts';
import {pinnedGet} from './news-safe-feed.mjs';
import {continuousNewsEnabled,recordSourceState} from './news-continuous.ts';
import {sourceRetryDeadline} from './news-source-health.ts';
import {evaluateVideo,videoEditorialActive,referenceVerdictVisible,VIDEO_RULESET} from './news/video-editorial.ts';
import {FORUM_RULES,forumSource,parseForumLinks,readForumJson} from './news/forum-links.ts';
import {SCD34_VIDEO_LEADS,SCD34_RESEARCH_LEADS,scd34ExpansionEnabled,SCD34_VIDEO_SLOTS,SCD34_MAX_VIDEO_CHANNELS,SCD34_VIDEO_INTERVAL_MS} from './news-scd34-leads.ts';
const HOUR=3600000,DAY=24*HOUR;
export type ReferenceFormat='video'|'research'|'social'|'forum';
type Source={key:string;format:ReferenceFormat;topic:Topic;publisher:string;id:string;interval:number};
export const VIDEO_CHANNELS:readonly Source[]=[
 {key:'krs',id:'UCAhSM44HoLZQrjGFttqvI5A',publisher:'KRSchannel - Learn Astrology',topic:'jyotish'},
 {key:'astrology-podcast',id:'UCjeqviBoLp-rsvPaelT8b5Q',publisher:'The Astrology Podcast',topic:'astrology'},
 {key:'biddy',id:'UCTJvFR_RtuvgQQ2_1ubSbUw',publisher:'Biddy Tarot',topic:'tarot'},
 {key:'benebell',id:'UCxy7GWlYL8RSb2JwJrzh8PA',publisher:'Benebell Wen',topic:'tarot'},
 {key:'adriene',id:'UCFKE7WVJfvaHW5q283SxchA',publisher:'Yoga With Adriene',topic:'yoga'},
 {key:'yoga-institute',id:'UCihUiDJzjyo2ov_qGtW33lw',publisher:'The Yoga Institute',topic:'yoga'},
 {key:'plum-village',id:'UCcv7KJIAsiddB2YRegvrF7g',publisher:'Plum Village',topic:'meditation'},
 {key:'vedanta-ny',id:'UCZOKv_xnTzyLD9RJmbBUV9Q',publisher:'Vedanta Society of New York',topic:'vedic'},
 {key:'habits',id:'UCuo-ccyhxSv5wwWxRl_0W5w',publisher:'Develop Good Habits',topic:'self-development'},
 {key:'nasa',id:'UCLA_DiR1FfKNvjuUpBHmylQ',publisher:'NASA',topic:'astronomy'}
].map(s=>({...s,topic:s.topic as Topic,key:'scd30-video:'+s.key,format:'video' as const,interval:3*HOUR}));
export const SCD34_VIDEO_CHANNELS:readonly Source[]=SCD34_VIDEO_LEADS.map(s=>({key:'scd34-video:'+s.key,id:s.id,publisher:s.publisher,topic:s.topic,format:'video',interval:SCD34_VIDEO_INTERVAL_MS}));
export const SCD34_RESEARCH_SOURCES:readonly Source[]=SCD34_RESEARCH_LEADS.map(s=>({...s,key:'scd34-research:'+s.key,publisher:'Crossref',format:'research',interval:6*HOUR}));
const RESEARCH:readonly Source[]=[
 {key:'yoga',id:'yoga',topic:'yoga'},
 {key:'meditation',id:'mindfulness meditation',topic:'meditation'},
 {key:'habits',id:'habit formation',topic:'self-development'},
 {key:'astronomy',id:'astronomy',topic:'astronomy'}
].map(s=>({...s,topic:s.topic as Topic,key:'scd30-research:'+s.key,publisher:'Crossref',format:'research' as const,interval:6*HOUR}));
export function youtubeKeyConfigured(env=process.env){return /^[A-Za-z0-9_-]{20,128}$/.test(env.NEWS_YOUTUBE_API_KEY||'');}
export function referenceSources(env=process.env):Source[]{
 if(!continuousNewsEnabled(env))return [];
 const keys=new Set((env.NEWS_SCD30_VIDEO_KEYS||'').split(',').map(x=>x.trim()));
 const blocked=new Set((env.NEWS_SOURCE_DISABLED_KEYS||'').split(',').map(x=>x.trim()));
 // Social source must be explicitly opted in by the account owner. Configuration
 // is operator controlled, never a visitor-supplied URL or arbitrary host.
 const social:Source[]=[];
 for(const item of (env.NEWS_SCD30_BLUESKY_PARTNERS||'').split(',').slice(0,20)){
  const [topic,did,...extra]=item.split('|');
  if(extra.length||!TOPICS.includes(topic as Topic)||!/^did:plc:[a-z2-7]{24}$/.test(did||''))continue;
  social.push({key:'scd30-social:'+did,format:'social',topic:topic as Topic,publisher:'Bluesky',id:did,interval:3*HOUR});
 }
 const expanded=scd34ExpansionEnabled(env);
 const extraVideo=new Set((env.NEWS_SCD34_VIDEO_KEYS||'').split(',').map(s=>s.trim()));
 const extraResearch=new Set((env.NEWS_SCD34_RESEARCH_KEYS||'').split(',').map(s=>s.trim()));
 const videos=youtubeKeyConfigured(env)?[
  ...VIDEO_CHANNELS.filter(s=>keys.has(s.key.slice('scd30-video:'.length))),
  ...(expanded?SCD34_VIDEO_CHANNELS.filter(s=>extraVideo.has(s.key.slice('scd34-video:'.length))):[])
 ].filter(s=>!blocked.has(s.key)):[];
 // Fail closed on expansion overflow or duplicate channel identity. The legacy
 // video lane remains usable; research/social never depend on video capacity.
 const legacy=videos.filter(s=>s.key.startsWith('scd30-video:'));
 const safeVideos=videos.length>SCD34_MAX_VIDEO_CHANNELS||new Set(videos.map(s=>s.id)).size!==videos.length?legacy:videos;
 return [...new Map([...safeVideos.map(s=>expanded?{...s,interval:SCD34_VIDEO_INTERVAL_MS}:s),
  ...(env.NEWS_SCD30_RESEARCH_ENABLED==='1'?[...RESEARCH,...(expanded?SCD34_RESEARCH_SOURCES.filter(s=>extraResearch.has(s.key.slice('scd34-research:'.length))):[])]:[]),
  ...social,...(env.NEWS_STACKEXCHANGE_LINKS_ENABLED==='1'?FORUM_RULES.map(rule=>forumSource(rule)):[])].filter(s=>!blocked.has(s.key)).map(s=>[s.key,s])).values()];
}
/** Configuration/probe registry is not permission to collect or expose video data.
 * Keep the video lane closed until the complete provider policy review is accepted.
 * This flag is an operator gate, not proof of compliance. */
export function runtimeReferenceSources(env=process.env):Source[]{
 return referenceSources(env).filter(s=>s.format!=='video'||env.NEWS_YOUTUBE_PUBLIC_APPROVED==='1');
}
type Reference={id:string;sourceKey:string;format:ReferenceFormat;url:string;title:string;publisher:string;topic:Topic;dateLabel:string;datePrecision:'instant'|'day';thumbnailUrl?:string|null;publishedAt:Date|null;checkedAt:Date;expiresAt:Date;editorialRuleset?:string|null;editorialKind?:string|null;editorialValidUntilDay?:string|null};
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const str=(v:unknown)=>typeof v==='string'?v:'';
const arr=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const hash=(v:string)=>createHash('sha256').update(v).digest('hex');
const iso=(value:string)=>{
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value))return null;
 const civil=new Date(value.slice(0,10)+'T00:00:00Z');
 if(!Number.isFinite(+civil)||civil.toISOString().slice(0,10)!==value.slice(0,10)||Number(value.slice(11,13))>23||Number(value.slice(14,16))>59||Number(value.slice(17,19))>59)return null;
 const d=new Date(value);return Number.isFinite(+d)?d:null;
};
const topicEvidence:Record<Topic,RegExp>={
 jyotish:/\b(?:jyotish|vedic astrology|nakshatra|navamsha|dasha|muhurta|rahu|ketu|lagna|kundali|graha|shani)\b/i,
 astrology:/\b(?:astrology|astrological|zodiac|horoscope|synastry|retrograde|birth chart|planetary transit)\b/i,
 tarot:/\b(?:tarot|arcana|rider.waite|tarot deck|tarot spread)\b/i,
 yoga:/\b(?:yoga|yogic|asana|pranayama|surya namaskar)\b/i,
 meditation:/\b(?:meditation|mindfulness|mindful|vipassana|zazen|dharma talk|thich nhat hanh|breathing practice)\b/i,
 vedic:/\b(?:vedanta|vedic|upanishad[s]?|bhagavad gita|brahma sutra|mahabharata|ramayana|shankara|swami sarvapriyananda|advaita)\b/i,
 'self-development':/\b(?:habit[s]?|personal growth|self compassion|self-development|emotional intelligence|procrastination|self awareness|mindset)\b/i,
 astronomy:/\b(?:astronomy|astronomers?|astrophysics|planet[s]?|asteroid[s]?|nebula[e]?|galaxies|galaxy|telescope|spacecraft|meteor[s]?|moon|lunar|solar|black hole|nasa|cosmic|cosmos)\b/i
};
function topical(title:string,source:Source,now:Date,url:string){
 if(title.length<15||title.length>300||editorialDecision(title,'')!=='ACCEPT')return false;
 if(/(?:cure[s]? (?:cancer|diabetes)|guaranteed healing|guaranteed wealth|win the lottery|book (?:a|your) reading|discount code)/i.test(title))return false;
 // Explicit planetary house placement is topical for a vetted Jyotish channel.
 const placement=source.format==='video'&&source.topic==='jyotish'&&/\b(?:sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)\s+in\s+(?:the\s+)?(?:[1-9]|1[0-2])(?:st|nd|rd|th)\s+house\b/i.test(title);
 return placement||topicEvidence[source.topic].test(title)||smartNewsTopic({title,url,source:source.publisher,language:'unknown',publishedAt:now,hint:source.topic,curatedSource:true})?.primary===source.topic;
}
function instantRow(source:Source,id:string,url:string,title:string,publisher:string,at:Date,now:Date):Reference|null{
 if(+at>+now)return null;
 const topicMatch=topical(title,source,now,url);
 const candidate={title,url,source:source.publisher,language:'unknown',publishedAt:at,publishedAccuracy:'published' as const,hint:source.topic,curatedSource:true};
 // Only explicitly certified individual channels may use the broader policy.
 if(source.format==='video'&&videoEditorialActive(source.key)){
  const decision=evaluateVideo(candidate,now,topicMatch,true);
  if(decision.decision!=='accept')return null;
  return {id,sourceKey:source.key,format:source.format,url,title,publisher,topic:source.topic,dateLabel:at.toISOString(),datePrecision:'instant',publishedAt:at,checkedAt:now,expiresAt:new Date(+now+12*HOUR),editorialRuleset:VIDEO_RULESET,editorialKind:decision.kind,editorialValidUntilDay:decision.validUntilDay};
 }
 if(!topicMatch)return null;
 if(source.format==='video'&&timeSensitiveTitle(title)&&!scdEligibleDate(candidate,+now))return null;
 if(+at<+now-7*DAY){
  if(source.format!=='video'||!smartEvergreen(candidate,+now,Infinity))return null;
 }
 return {id,sourceKey:source.key,format:source.format,url,title,publisher,topic:source.topic,dateLabel:at.toISOString(),datePrecision:'instant',publishedAt:at,checkedAt:now,expiresAt:new Date(+now+6*HOUR)};
}
/** The /xml/ path is a WebSub topic stub; /feeds/ returns channel uploads.
 * Never mistake a generic HTTP 200 Atom stub for successful polling. */
export function videoFeedUrl(channelId:string){
 if(!/^UC[A-Za-z0-9_-]{22}$/.test(channelId))throw Error('Invalid YouTube channel ID');
 return 'https://www.youtube.com/feeds/videos.xml?channel_id='+channelId;
}
export function inspectVideoFeed(xml:string,source:Source,now:Date){
 const rows:Reference[]=[],counts:Record<string,number>={},add=(key:string)=>{counts[key]=(counts[key]??0)+1;};
 if(source.format!=='video'||!/^UC[A-Za-z0-9_-]{22}$/.test(source.id)||xml.length>1500000||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Invalid YouTube Atom feed');
 const field=(node:string,tag:string)=>cleanDescription(node.match(new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+tag+'>','i'))?.[1]||'');
 const nodes=[...xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)].slice(0,30);
 const header=xml.split(/<entry\b/i,1)[0],headerId=field(header,'yt:channelId');
 // YouTube's top-level channelId may omit UC, but entry IDs must be exact.
 const identified=headerId===source.id||headerId===source.id.slice(2);
 if(headerId&&!identified)throw Error('YouTube feed channel mismatch');
 if(!nodes.length&&!identified)throw Error('YouTube unverified empty Atom feed (possible service stub)');
 const seen=new Set<string>();let raw7d=0,raw24h=0,latest:Date|null=null;
 for(const [,node] of nodes){
  const id=field(node,'yt:videoId'),channel=field(node,'yt:channelId'),at=iso(field(node,'published')),title=field(node,'title');
  if(!/^[A-Za-z0-9_-]{11}$/.test(id)||channel!==source.id){add('identity_mismatch');continue;}
  if(!at){add('invalid_original_date');continue;}
  if(seen.has(id)){add('duplicate');continue;}seen.add(id);
  if(+at>+now){add('future_date');continue;}
  if(!latest||at>latest)latest=at;
  const recent=+at>=+now-7*DAY;
  if(recent){raw7d++;if(+at>=+now-DAY)raw24h++;}
  const row=instantRow(source,'video:'+id,'https://www.youtube.com/watch?v='+id,title,source.publisher,at,now);
  if(row)rows.push({...row,thumbnailUrl:verifiedVideoThumbnail(snippet.thumbnails,id)});else add(recent?'editorial_or_topic_filter':'outside_7d');
 }
 if(nodes.length&&counts.identity_mismatch===nodes.length)throw Error('YouTube feed has no matching channel entries');
 return {rows,parsed:nodes.length,raw7d,raw24h,latestPublisherDate:latest,counts,checkedVideoIds:[...seen]};
}
export function parseVideoFeed(xml:string,source:Source,now:Date):Reference[]{
 return inspectVideoFeed(xml,source,now).rows;
}
export function parseResearchResponse(raw:unknown,source:Source,now:Date):Reference[]{
 if(source.format!=='research'||obj(raw).status!=='ok')throw Error('Crossref invalid response');
 const output:Reference[]=[];
 for(const value of arr(obj(obj(raw).message).items).slice(0,30)){
  const v=obj(value),doi=str(v.DOI).toLowerCase(),title=cleanDescription(str(arr(v.title)[0])),publisher=cleanDescription(str(v.publisher)).slice(0,200);
  if(v.type!=='journal-article'||!/^10\.\d{4,9}\/[a-z0-9._;()/:+-]{1,170}$/i.test(doi)||!publisher||arr(v['update-to']).length)continue;
  const parts=arr(arr(obj(v.published)['date-parts'])[0]);
  if(parts.length!==3||!parts.every(Number.isInteger))continue;
  const [y,m,d]=parts as number[],date=new Date(Date.UTC(y,m-1,d));
  if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)continue;
  const day=date.toISOString().slice(0,10);
  if(day>kyivNewsDay(+now)||+date<+now-8*DAY)continue;
  const url='https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/');
  if(!topical(title,source,now,url))continue;
  output.push({id:'research:'+hash(doi),sourceKey:source.key,format:'research',url,title,publisher,topic:source.topic,dateLabel:day,datePrecision:'day',publishedAt:null,checkedAt:now,expiresAt:new Date(+now+24*HOUR)});
 }
 return [...new Map(output.map(r=>[r.id,r])).values()];
}
export function parseSocialResponse(raw:unknown,source:Source,now:Date):Reference[]{
 if(source.format!=='social'||!Array.isArray(obj(raw).feed))throw Error('Bluesky invalid response');
 const output:Reference[]=[];
 for(const v of arr(obj(raw).feed).slice(0,30)){
  const entry=obj(v),post=obj(entry.post),author=obj(post.author),record=obj(post.record);
  if(entry.reason||entry.reply||record.reply||author.did!==source.id||record.$type!=='app.bsky.feed.post'||arr(author.labels).length||arr(post.labels).length)continue;
  const uri=str(post.uri),prefix='at://'+source.id+'/app.bsky.feed.post/';
  const key=uri.startsWith(prefix)?uri.slice(prefix.length):'';
  if(!/^[a-zA-Z0-9._~-]{1,128}$/.test(key))continue;
  const at=iso(str(record.createdAt)),indexed=iso(str(post.indexedAt));
  if(!at||!indexed||+indexed>+now||Math.abs(+indexed-+at)>DAY)continue;
  // Partner opt-in authorizes a short original excerpt, no full post/images.
  const title=cleanDescription(str(record.text)).slice(0,160),publisher=cleanDescription(str(author.displayName)||str(author.handle)).slice(0,200);
  if(!publisher)continue;
  const row=instantRow(source,'social:'+hash(uri),'https://bsky.app/profile/'+source.id+'/post/'+key,title,publisher,at,now);
  if(row)output.push(row);
 }
 return [...new Map(output.map(r=>[r.id,r])).values()];
}
export const referenceProviderCooldown=(reason:string)=>/HTTP 429|HTTP 5\d\d|(?:YouTube|Stack Exchange) API HTTP (?:401|403)|rate.?limit|retry.after/i.test(reason);
export function dueReferenceSources(sources:readonly Source[],states:readonly {key:string;lastAttemptAt:Date;retryUntil:Date|null;lastError?:string|null}[],now:Date,videoSlots=1){
 const map=new Map(states.map(s=>[s.key,s])),blocked=new Set<ReferenceFormat>();
 for(const source of sources){const s=map.get(source.key);if(s?.retryUntil&&+s.retryUntil>+now&&referenceProviderCooldown(s.lastError||''))blocked.add(source.format);}
 const slots=Number.isInteger(videoSlots)?Math.max(1,Math.min(SCD34_VIDEO_SLOTS,videoSlots)):1;
 const out:Source[]=[],used=new Map<ReferenceFormat,number>();
 for(const source of [...sources].sort((a,b)=>(+(map.get(a.key)?.lastAttemptAt??0))-(+(map.get(b.key)?.lastAttemptAt??0))||a.key.localeCompare(b.key))){
  const state=map.get(source.key);
  if(blocked.has(source.format)||(used.get(source.format)||0)>=(source.format==='video'?slots:1)||state?.retryUntil&&+state.retryUntil>+now||state&&+now-+state.lastAttemptAt<source.interval)continue;
  out.push(source);used.set(source.format,(used.get(source.format)||0)+1);
 }
 return out; // bounded per format; legacy one video, SCD34 up to eight
}
async function readJson(url:URL){
 const r=await pinnedGet(url.href,{accept:'application/json',maxBytes:1000000});
 if(r.status!==200){
  const retry=Array.isArray(r.headers['retry-after'])?r.headers['retry-after'][0]:r.headers['retry-after'];
  const err=new Error('HTTP '+r.status) as Error&{retryAfter?:string};err.retryAfter=typeof retry==='string'?retry:undefined;throw err;
 }
 return JSON.parse(r.body);
}
export function retryDeadline(reason:string,retryAfter:string|undefined,now:Date,failures:number){
 return Math.max(sourceRetryDeadline(reason,retryAfter,+now,failures),/YouTube API HTTP (?:401|403)/.test(reason)?+now+12*HOUR:0);
}
/** Documented Data API only. No polling of youtube.com website or feed paths.
 * Credential is server-side and errors never include the request URL or body. */
type YouTubeMethod='channels'|'playlistItems'|'videos';
type YouTubeRead=(method:YouTubeMethod,params:Record<string,string>,key:string)=>Promise<unknown>;
export async function readYouTubeJson(method:YouTubeMethod,params:Record<string,string>,key:string):Promise<unknown>{
 if(!['channels','playlistItems','videos'].includes(method)||!/^[A-Za-z0-9_-]{20,128}$/.test(key))throw Error('YouTube API credentials unavailable');
 const url=new URL('https://youtube.googleapis.com/youtube/v3/'+method);
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
 url.searchParams.set('key',key);
 let response:Awaited<ReturnType<typeof pinnedGet>>;
 try{response=await pinnedGet(url.href,{accept:'application/json',maxBytes:1000000});}
 catch{throw Error('YouTube API transport failure');}
 if(response.status!==200){
  const error=new Error('YouTube API HTTP '+response.status) as Error&{retryAfter?:string};
  const retry=response.headers['retry-after'];if(typeof retry==='string'&&retry.length<=128)error.retryAfter=retry;
  throw error;
 }
 try{return JSON.parse(response.body);}catch{throw Error('YouTube API invalid JSON');}
}
function apiItems(raw:unknown){
 if(!Array.isArray(obj(raw).items))throw Error('YouTube API missing items');
 return arr(obj(raw).items);
}
/** Only the unmodified thumbnail URL from the existing official videos response.
 * Require HTTPS, an exact provider host and a path bound to the verified video ID. */
export function verifiedVideoThumbnail(thumbnails:unknown,id:string):string|null{
 if(!/^[A-Za-z0-9_-]{11}$/.test(id))return null;
 for(const size of ['medium','high','standard','default','maxres']){
  const value=str(obj(obj(thumbnails)[size]).url);
  try{
   const u=new URL(value);
   if(u.protocol==='https:'&&u.hostname==='i.ytimg.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&
    new RegExp('^/vi(?:_webp)?/'+id+'/(?:default|mqdefault|hqdefault|sddefault|maxresdefault)\\.(?:jpg|webp)source:Source,now:Date,key=process.env.NEWS_YOUTUBE_API_KEY||'',read:YouTubeRead=readYouTubeJson,onReviewCandidate?:(candidate:{id:string;channelId:string;sourceKey:string;topic:Topic;url:string;title:string;publishedAt:string})=>void):Promise<ReturnType<typeof inspectVideoFeed>>{
 if(!/^[A-Za-z0-9_-]{20,128}$/.test(key))throw Error('YouTube API credentials unavailable');
 if(source.format!=='video'||!/^UC[A-Za-z0-9_-]{22}$/.test(source.id))throw Error('Invalid YouTube source');
 const channels=apiItems(await read('channels',{part:'contentDetails',id:source.id,fields:'items(id,contentDetails/relatedPlaylists/uploads)'},key));
 if(channels.length!==1||obj(channels[0]).id!==source.id)throw Error('YouTube API channel mismatch');
 const playlist=str(obj(obj(obj(channels[0]).contentDetails).relatedPlaylists).uploads);
 if(!/^UU[A-Za-z0-9_-]{22}$/.test(playlist))throw Error('YouTube API uploads playlist unavailable');
 const entries=apiItems(await read('playlistItems',{part:'contentDetails',playlistId:playlist,maxResults:'50',fields:'items(contentDetails/videoId)'},key)).slice(0,50);
 const ids=[...new Set(entries.map(e=>str(obj(obj(e).contentDetails).videoId)).filter(id=>/^[A-Za-z0-9_-]{11}$/.test(id)))];
 const rows:Reference[]=[],counts:Record<string,number>={},add=(k:string)=>{counts[k]=(counts[k]??0)+1;};
 let raw7d=0,raw24h=0,latest:Date|null=null;
 const videos=ids.length?apiItems(await read('videos',{part:'snippet,status',id:ids.join(','),fields:'items(id,snippet(channelId,title,publishedAt,liveBroadcastContent,thumbnails),status(privacyStatus,uploadStatus))'},key)):[];
 const byId=new Map(videos.map(v=>[str(obj(v).id),obj(v)]));
 for(const id of ids){
  const v=byId.get(id),snippet=obj(v?.snippet),status=obj(v?.status);
  if(!v||status.privacyStatus!=='public'||status.uploadStatus!=='processed'){add('unavailable_or_nonpublic');continue;}
  if(snippet.channelId!==source.id){add('identity_mismatch');continue;}
  if(snippet.liveBroadcastContent==='upcoming'||snippet.liveBroadcastContent==='live'){add('not_completed');continue;}
  const at=iso(str(snippet.publishedAt)),title=cleanDescription(str(snippet.title));
  if(!at){add('invalid_original_date');continue;}
  if(+at>+now){add('future_date');continue;}
  if(!latest||at>latest)latest=at;
  const recent=+at>=+now-7*DAY;
  if(recent){raw7d++;if(+at>=+now-DAY)raw24h++;}
  onReviewCandidate?.({id,channelId:source.id,sourceKey:source.key,topic:source.topic,url:'https://www.youtube.com/watch?v='+id,title,publishedAt:at.toISOString()});
  const row=instantRow(source,'video:'+id,'https://www.youtube.com/watch?v='+id,title,source.publisher,at,now);
  if(row)rows.push(row);else add(recent?'editorial_or_topic_filter':'outside_7d');
 }
 if(entries.length&&!ids.length)throw Error('YouTube API invalid playlist items');
 return {rows,parsed:entries.length,raw7d,raw24h,latestPublisherDate:latest,counts,checkedVideoIds:ids};
}

export async function fetchReferences(source:Source,now:Date,onVideoEvidence?:(evidence:ReturnType<typeof inspectVideoFeed>)=>void):Promise<Reference[]>{
 if(source.format==='video'){
  const evidence=await fetchYouTubeEvidence(source,now);onVideoEvidence?.(evidence);return evidence.rows;
 }
 if(source.format==='forum')return parseForumLinks(await readForumJson(source),source,now);
 if(source.format==='research'){
  const url=new URL('https://api.crossref.org/works');
  url.searchParams.set('query.title',source.id);url.searchParams.set('filter','from-pub-date:'+kyivNewsDay(+now-7*DAY)+',until-pub-date:'+kyivNewsDay(+now)+',type:journal-article');
  url.searchParams.set('sort','published');url.searchParams.set('order','desc');url.searchParams.set('rows','30');
  url.searchParams.set('select','DOI,title,published,publisher,type,update-to');
  const email=process.env.NEWS_SCD30_CROSSREF_MAILTO;if(email&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))url.searchParams.set('mailto',email);
  return parseResearchResponse(await readJson(url),source,now);
 }
 const url=new URL('https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed');
 url.searchParams.set('actor',source.id);url.searchParams.set('filter','posts_no_replies');url.searchParams.set('limit','30');
 return parseSocialResponse(await readJson(url),source,now);
}
/** Separate distributed lease, bounded work, no public requests on page visits. */
/** In active mode a successful bounded playlist check is not proof that
 * unobserved IDs have disappeared. Delete only checked, no-longer-eligible IDs.
 * Unobserved rows keep their original (bounded) expiry; never extend it here. */
export function referenceDeletionFilter(sourceKey:string,eligibleIds:string[],checkedVideoIds?:string[]){
 if(checkedVideoIds!==undefined)return {sourceKey,id:{in:checkedVideoIds.map(id=>'video:'+id),notIn:eligibleIds}};
 return {sourceKey,...(eligibleIds.length?{id:{notIn:eligibleIds}}:{})};
}
export async function refreshReferences(db:PrismaService,now=new Date(),fetcher=fetchReferences){
 const sources=runtimeReferenceSources();
 if(!continuousNewsEnabled())return;
 const expanded=scd34ExpansionEnabled();
 const started=Date.now();
 const token=randomUUID(),lease='scd30-references';
 await db.newsIngestionLease.upsert({where:{id:lease},create:{id:lease,token:'unclaimed',expiresAt:new Date(0)},update:{}});
 if(!(await db.newsIngestionLease.updateMany({where:{id:lease,expiresAt:{lte:now}},data:{token,expiresAt:new Date(+now+(expanded?12:5)*60000)}})).count)return;
 try{
  const states=await db.newsSourceState.findMany({where:{key:{in:sources.map(s=>s.key)}}});
  const blockedThisRun=new Set<ReferenceFormat>();
  const due=dueReferenceSources(sources,states,now,expanded?SCD34_VIDEO_SLOTS:1);
  // Preserve research/social service even when the video queue is large.
  if(expanded)due.sort((a,b)=>Number(a.format==='video')-Number(b.format==='video'));
  for(const source of due){
   if(blockedThisRun.has(source.format))continue;
   if(Date.now()-started>(expanded?9:3)*60000)break;
   try{
    let checkedVideoIds:string[]|undefined;
    const rows=await fetcher(source,now,e=>{checkedVideoIds=e.checkedVideoIds;});
    const ids=rows.map(r=>r.id);
    await db.$transaction([
     ...rows.map(r=>db.newsReference.upsert({where:{id:r.id},create:r,update:{...r,thumbnailUrl:r.thumbnailUrl??null,editorialRuleset:r.editorialRuleset??null,editorialKind:r.editorialKind??null,editorialValidUntilDay:r.editorialValidUntilDay??null}})),
     db.newsReference.deleteMany({where:referenceDeletionFilter(source.key,ids,source.format==='video'&&videoEditorialActive(source.key)?checkedVideoIds??[]:undefined)})
    ]);
    // Video health records only our own network/processing success. Do not
    // persist or display derived YouTube content totals or publisher-date trends.
    const video=source.format==='video';
    await recordSourceState(db,{key:source.key,now:new Date(),status:video||rows.length?'ok':'empty',failure:null,retryUntil:0,rawCount:video?0:rows.length,freshCount:video?0:rows.filter(r=>r.publishedAt&&+r.publishedAt>=+now-DAY).length,acceptedCount:video?0:rows.length,latestDate:video?null:rows.reduce<Date|null>((best,r)=>r.publishedAt&&(!best||r.publishedAt>best)?r.publishedAt:best,null)});
   }catch(error){
    const reason=String(error).slice(0,300);
    if(referenceProviderCooldown(reason))blockedThisRun.add(source.format);
    const failureStreak=(states.find(s=>s.key===source.key)?.failureStreak??0)+1;
    await recordSourceState(db,{key:source.key,now:new Date(),status:'error',failure:reason,retryUntil:retryDeadline(reason,(error as {retryAfter?:string})?.retryAfter,now,failureStreak),rawCount:0,freshCount:0,acceptedCount:0,latestDate:null});
   }
  }
  await db.newsReference.deleteMany({where:{OR:[{expiresAt:{lte:now}},{sourceKey:{notIn:sources.map(s=>s.key)}}]}});
 }finally{await db.newsIngestionLease.updateMany({where:{id:lease,token},data:{token:'unclaimed',expiresAt:new Date(0)}});}
}
export async function publicReferences(db:PrismaService,topic?:Topic,now=new Date()){
 const sources=runtimeReferenceSources();if(!sources.length)return [];
 const query={where:{sourceKey:{in:sources.map(s=>s.key)},expiresAt:{gt:now},...(topic?{topic}:{})},orderBy:[{dateLabel:'desc' as const},{id:'asc' as const}],select:{id:true,format:true,url:true,title:true,publisher:true,topic:true,dateLabel:true,datePrecision:true,thumbnailUrl:true,sourceKey:true,publishedAt:true,editorialRuleset:true,editorialKind:true,editorialValidUntilDay:true}};
 // Per-topic bounded reads prevent busy channels from hiding scarce topics
 // on the main page, irrespective of source upload cadence.
 const lanes=(['video','research','social','forum'] as const).filter(format=>sources.some(s=>s.format===format));
 const jobs=lanes.flatMap(format=>format==='video'&&!topic?
  TOPICS.map(t=>db.newsReference.findMany({...query,where:{...query.where,format,topic:t},take:10})):
  [db.newsReference.findMany({...query,where:{...query.where,format},take:80})]);
 const rows=(await Promise.all(jobs)).flat();
 return rows.filter(r=>referenceVerdictVisible(r,now)).sort((a,b)=>b.dateLabel.localeCompare(a.dateLabel)||a.id.localeCompare(b.id)).map(({sourceKey,publishedAt,editorialRuleset,editorialKind,editorialValidUntilDay,thumbnailUrl,...r})=>{const preview=r.format==='video'?verifiedVideoThumbnail({medium:{url:thumbnailUrl}},r.id.replace(/^video:/,'')):null;return preview?{...r,thumbnailUrl:preview}:r;});
}
).test(u.pathname))return value;
  }catch{}
 }
 return null;
}

export async function fetchYouTubeEvidence(source:Source,now:Date,key=process.env.NEWS_YOUTUBE_API_KEY||'',read:YouTubeRead=readYouTubeJson,onReviewCandidate?:(candidate:{id:string;channelId:string;sourceKey:string;topic:Topic;url:string;title:string;publishedAt:string})=>void):Promise<ReturnType<typeof inspectVideoFeed>>{
 if(!/^[A-Za-z0-9_-]{20,128}$/.test(key))throw Error('YouTube API credentials unavailable');
 if(source.format!=='video'||!/^UC[A-Za-z0-9_-]{22}$/.test(source.id))throw Error('Invalid YouTube source');
 const channels=apiItems(await read('channels',{part:'contentDetails',id:source.id,fields:'items(id,contentDetails/relatedPlaylists/uploads)'},key));
 if(channels.length!==1||obj(channels[0]).id!==source.id)throw Error('YouTube API channel mismatch');
 const playlist=str(obj(obj(obj(channels[0]).contentDetails).relatedPlaylists).uploads);
 if(!/^UU[A-Za-z0-9_-]{22}$/.test(playlist))throw Error('YouTube API uploads playlist unavailable');
 const entries=apiItems(await read('playlistItems',{part:'contentDetails',playlistId:playlist,maxResults:'50',fields:'items(contentDetails/videoId)'},key)).slice(0,50);
 const ids=[...new Set(entries.map(e=>str(obj(obj(e).contentDetails).videoId)).filter(id=>/^[A-Za-z0-9_-]{11}$/.test(id)))];
 const rows:Reference[]=[],counts:Record<string,number>={},add=(k:string)=>{counts[k]=(counts[k]??0)+1;};
 let raw7d=0,raw24h=0,latest:Date|null=null;
 const videos=ids.length?apiItems(await read('videos',{part:'snippet,status',id:ids.join(','),fields:'items(id,snippet(channelId,title,publishedAt,liveBroadcastContent),status(privacyStatus,uploadStatus))'},key)):[];
 const byId=new Map(videos.map(v=>[str(obj(v).id),obj(v)]));
 for(const id of ids){
  const v=byId.get(id),snippet=obj(v?.snippet),status=obj(v?.status);
  if(!v||status.privacyStatus!=='public'||status.uploadStatus!=='processed'){add('unavailable_or_nonpublic');continue;}
  if(snippet.channelId!==source.id){add('identity_mismatch');continue;}
  if(snippet.liveBroadcastContent==='upcoming'||snippet.liveBroadcastContent==='live'){add('not_completed');continue;}
  const at=iso(str(snippet.publishedAt)),title=cleanDescription(str(snippet.title));
  if(!at){add('invalid_original_date');continue;}
  if(+at>+now){add('future_date');continue;}
  if(!latest||at>latest)latest=at;
  const recent=+at>=+now-7*DAY;
  if(recent){raw7d++;if(+at>=+now-DAY)raw24h++;}
  onReviewCandidate?.({id,channelId:source.id,sourceKey:source.key,topic:source.topic,url:'https://www.youtube.com/watch?v='+id,title,publishedAt:at.toISOString()});
  const row=instantRow(source,'video:'+id,'https://www.youtube.com/watch?v='+id,title,source.publisher,at,now);
  if(row)rows.push(row);else add(recent?'editorial_or_topic_filter':'outside_7d');
 }
 if(entries.length&&!ids.length)throw Error('YouTube API invalid playlist items');
 return {rows,parsed:entries.length,raw7d,raw24h,latestPublisherDate:latest,counts,checkedVideoIds:ids};
}

export async function fetchReferences(source:Source,now:Date,onVideoEvidence?:(evidence:ReturnType<typeof inspectVideoFeed>)=>void):Promise<Reference[]>{
 if(source.format==='video'){
  const evidence=await fetchYouTubeEvidence(source,now);onVideoEvidence?.(evidence);return evidence.rows;
 }
 if(source.format==='forum')return parseForumLinks(await readForumJson(source),source,now);
 if(source.format==='research'){
  const url=new URL('https://api.crossref.org/works');
  url.searchParams.set('query.title',source.id);url.searchParams.set('filter','from-pub-date:'+kyivNewsDay(+now-7*DAY)+',until-pub-date:'+kyivNewsDay(+now)+',type:journal-article');
  url.searchParams.set('sort','published');url.searchParams.set('order','desc');url.searchParams.set('rows','30');
  url.searchParams.set('select','DOI,title,published,publisher,type,update-to');
  const email=process.env.NEWS_SCD30_CROSSREF_MAILTO;if(email&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))url.searchParams.set('mailto',email);
  return parseResearchResponse(await readJson(url),source,now);
 }
 const url=new URL('https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed');
 url.searchParams.set('actor',source.id);url.searchParams.set('filter','posts_no_replies');url.searchParams.set('limit','30');
 return parseSocialResponse(await readJson(url),source,now);
}
/** Separate distributed lease, bounded work, no public requests on page visits. */
/** In active mode a successful bounded playlist check is not proof that
 * unobserved IDs have disappeared. Delete only checked, no-longer-eligible IDs.
 * Unobserved rows keep their original (bounded) expiry; never extend it here. */
export function referenceDeletionFilter(sourceKey:string,eligibleIds:string[],checkedVideoIds?:string[]){
 if(checkedVideoIds!==undefined)return {sourceKey,id:{in:checkedVideoIds.map(id=>'video:'+id),notIn:eligibleIds}};
 return {sourceKey,...(eligibleIds.length?{id:{notIn:eligibleIds}}:{})};
}
export async function refreshReferences(db:PrismaService,now=new Date(),fetcher=fetchReferences){
 const sources=runtimeReferenceSources();
 if(!continuousNewsEnabled())return;
 const expanded=scd34ExpansionEnabled();
 const started=Date.now();
 const token=randomUUID(),lease='scd30-references';
 await db.newsIngestionLease.upsert({where:{id:lease},create:{id:lease,token:'unclaimed',expiresAt:new Date(0)},update:{}});
 if(!(await db.newsIngestionLease.updateMany({where:{id:lease,expiresAt:{lte:now}},data:{token,expiresAt:new Date(+now+(expanded?12:5)*60000)}})).count)return;
 try{
  const states=await db.newsSourceState.findMany({where:{key:{in:sources.map(s=>s.key)}}});
  const blockedThisRun=new Set<ReferenceFormat>();
  const due=dueReferenceSources(sources,states,now,expanded?SCD34_VIDEO_SLOTS:1);
  // Preserve research/social service even when the video queue is large.
  if(expanded)due.sort((a,b)=>Number(a.format==='video')-Number(b.format==='video'));
  for(const source of due){
   if(blockedThisRun.has(source.format))continue;
   if(Date.now()-started>(expanded?9:3)*60000)break;
   try{
    let checkedVideoIds:string[]|undefined;
    const rows=await fetcher(source,now,e=>{checkedVideoIds=e.checkedVideoIds;});
    const ids=rows.map(r=>r.id);
    await db.$transaction([
     ...rows.map(r=>db.newsReference.upsert({where:{id:r.id},create:r,update:{...r,editorialRuleset:r.editorialRuleset??null,editorialKind:r.editorialKind??null,editorialValidUntilDay:r.editorialValidUntilDay??null}})),
     db.newsReference.deleteMany({where:referenceDeletionFilter(source.key,ids,source.format==='video'&&videoEditorialActive(source.key)?checkedVideoIds??[]:undefined)})
    ]);
    // Video health records only our own network/processing success. Do not
    // persist or display derived YouTube content totals or publisher-date trends.
    const video=source.format==='video';
    await recordSourceState(db,{key:source.key,now:new Date(),status:video||rows.length?'ok':'empty',failure:null,retryUntil:0,rawCount:video?0:rows.length,freshCount:video?0:rows.filter(r=>r.publishedAt&&+r.publishedAt>=+now-DAY).length,acceptedCount:video?0:rows.length,latestDate:video?null:rows.reduce<Date|null>((best,r)=>r.publishedAt&&(!best||r.publishedAt>best)?r.publishedAt:best,null)});
   }catch(error){
    const reason=String(error).slice(0,300);
    if(referenceProviderCooldown(reason))blockedThisRun.add(source.format);
    const failureStreak=(states.find(s=>s.key===source.key)?.failureStreak??0)+1;
    await recordSourceState(db,{key:source.key,now:new Date(),status:'error',failure:reason,retryUntil:retryDeadline(reason,(error as {retryAfter?:string})?.retryAfter,now,failureStreak),rawCount:0,freshCount:0,acceptedCount:0,latestDate:null});
   }
  }
  await db.newsReference.deleteMany({where:{OR:[{expiresAt:{lte:now}},{sourceKey:{notIn:sources.map(s=>s.key)}}]}});
 }finally{await db.newsIngestionLease.updateMany({where:{id:lease,token},data:{token:'unclaimed',expiresAt:new Date(0)}});}
}
export async function publicReferences(db:PrismaService,topic?:Topic,now=new Date()){
 const sources=runtimeReferenceSources();if(!sources.length)return [];
 const query={where:{sourceKey:{in:sources.map(s=>s.key)},expiresAt:{gt:now},...(topic?{topic}:{})},orderBy:[{dateLabel:'desc' as const},{id:'asc' as const}],select:{id:true,format:true,url:true,title:true,publisher:true,topic:true,dateLabel:true,datePrecision:true,sourceKey:true,publishedAt:true,editorialRuleset:true,editorialKind:true,editorialValidUntilDay:true}};
 // Per-topic bounded reads prevent busy channels from hiding scarce topics
 // on the main page, irrespective of source upload cadence.
 const lanes=(['video','research','social','forum'] as const).filter(format=>sources.some(s=>s.format===format));
 const jobs=lanes.flatMap(format=>format==='video'&&!topic?
  TOPICS.map(t=>db.newsReference.findMany({...query,where:{...query.where,format,topic:t},take:10})):
  [db.newsReference.findMany({...query,where:{...query.where,format},take:80})]);
 const rows=(await Promise.all(jobs)).flat();
 return rows.filter(r=>referenceVerdictVisible(r,now)).sort((a,b)=>b.dateLabel.localeCompare(a.dateLabel)||a.id.localeCompare(b.id)).map(({sourceKey,publishedAt,editorialRuleset,editorialKind,editorialValidUntilDay,...r})=>r);
}
