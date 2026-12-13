import test from 'node:test';
import assert from 'node:assert/strict';
import {evidenceRows,candidateVisibility,watchdogStatus,continuousNewsEnabled} from '../apps/api/src/news-continuous.ts';
import {VIDEO_CHANNELS,referenceSources,parseVideoFeed,videoFeedUrl,inspectVideoFeed,fetchYouTubeEvidence,youtubeKeyConfigured,parseResearchResponse,parseSocialResponse,dueReferenceSources,retryDeadline} from '../apps/api/src/news-reference.ts';
import {SCD34_VIDEO_CHANNELS,SCD34_RESEARCH_SOURCES,referenceProviderCooldown,runtimeReferenceSources} from '../apps/api/src/news-reference.ts';
import {SCD34_VIDEO_LEADS,SCD34_TEXT_LEADS,SCD34_VIDEO_SLOTS,SCD34_VIDEO_INTERVAL_MS} from '../apps/api/src/news-scd34-leads.ts';
import {newsStability,stabilityTrend,sourceContinuity,sufficientlyObservedDay} from '../apps/api/src/news-stability.ts';
import {kyivNewsDayStart,TOPICS} from '../apps/api/src/news-domain.ts';
import {summarizeQualification} from './news-scd34-report.mjs';
import {buildAdaptiveDiscoveryPlan} from '../apps/api/src/news-adaptive-discovery.ts';
import {selectedNewsSources} from '../apps/api/src/news-sources.ts';
import {validReference} from '../apps/web/lib/news-public.ts';
import {relatedReferenceVideo} from '../apps/web/lib/news-video-context.ts';
const now=new Date('2026-12-11T19:00:00Z'), H=3600000, DAY=24*H;
const enabled={NEWS_YOUTUBE_API_KEY:'fixture_key_not_a_real_credential',NEWS_SCD30_ENABLED:'1',NEWS_SCD30_VIDEO_KEYS:'adriene,nasa,vedanta-ny',NEWS_SCD30_RESEARCH_ENABLED:'1'};
test('SCD30 gates all new lanes; disable per source, no unapproved social accounts',()=>{
 assert.equal(continuousNewsEnabled({}),false);
 assert.deepEqual(referenceSources({NEWS_SCD30_VIDEO_KEYS:'adriene'}),[]);
 assert.equal(referenceSources(enabled).length,7);
 assert.equal(referenceSources({...enabled,NEWS_SOURCE_DISABLED_KEYS:'scd30-video:adriene'}).length,6);
 assert.equal(VIDEO_CHANNELS.length,10);
 assert.equal(referenceSources({...enabled,NEWS_SCD30_BLUESKY_PARTNERS:'yoga|https://evil.example'}).length,7);
 const settings={NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SCD21_ADAPTIVE_ENABLED:'1',NEWS_SCD30_SITE_KEYS:'scd30-universe-today-sitemap'};
 assert.ok(!selectedNewsSources(settings).rss.some(s=>s.key.startsWith('scd30-')));
 assert.ok(selectedNewsSources({...settings,NEWS_SCD30_ENABLED:'1'}).rss.some(s=>s.key==='scd30-universe-today-sitemap'));
});
test('candidate observations are canonical, bounded and do not invent publisher dates',()=>{
 const c={url:'https://example.org/a?utm_source=test',title:'Yoga research today',publishedAt:now,source:'Example',language:'en'};
 const rows=evidenceRows('test','yoga',[c,{...c,url:'https://example.org/a'},{...c,url:'http://example.org/b'},{...c,url:'https://example.org/c',publishedAccuracy:'published'}],now);
 assert.equal(rows.length,2);assert.equal(rows[0].publishedAccuracy,'observed');assert.equal(rows[1].publishedAccuracy,'published');
 assert.equal(candidateVisibility('accepted',undefined,false,false),'missing_article');
 assert.equal(candidateVisibility('off_topic',undefined,false,false),'off_topic');
 assert.equal(candidateVisibility('accepted',{status:'HIDDEN'},true,true),'moderated');
 assert.equal(candidateVisibility('accepted',{status:'PUBLISHED',title:'Yoga',language:'en'},false,false),'portal_rejected');
 assert.equal(watchdogStatus({configured:4,observed:0,failed:0,candidates:0,visible:0,pending:0,rejected:0}),'source_unobserved');
 assert.equal(watchdogStatus({configured:4,observed:4,failed:4,candidates:0,visible:0,pending:0,rejected:0}),'source_failures');
 assert.equal(watchdogStatus({configured:4,observed:4,failed:0,candidates:8,visible:2,pending:0,rejected:6}),'classification_or_portal_gap');
});
test('YouTube strict channel, original timestamp, age and topic; no updated-only date',()=>{
 const s=VIDEO_CHANNELS.find(s=>s.key==='scd30-video:adriene');
 const entry=(id='abcdefghijk',channel=s.id,date='2026-12-11T11:00:00Z',title='Gentle yoga practice for a healthy back')=>'<entry><yt:videoId>'+id+'</yt:videoId><yt:channelId>'+channel+'</yt:channelId><title>'+title+'</title><published>'+date+'</published></entry>';
 const xml='<feed>'+entry()+entry('12345678901','UCwrong')+entry('22222222222',s.id,'2026-12-12T11:00:00Z')+entry('33333333333',s.id,'2026-02-31T11:00:00Z')+entry('44444444444',s.id,'2026-12-11T11:00:00Z','Buy a luxury car today')+entry().replaceAll('published','updated')+'</feed>';
 const rows=parseVideoFeed(xml,s,now);assert.equal(rows.length,1);assert.equal(rows[0].url,'https://www.youtube.com/watch?v=abcdefghijk');assert.equal(rows[0].datePrecision,'instant');
 assert.equal(validReference(rows[0]),true);
 assert.equal(validReference({...rows[0],url:'https://www.youtube.com.evil.example/watch?v=abcdefghijk'}),false);
 assert.equal(relatedReferenceVideo({topic:'yoga',title:'Gentle yoga for a healthy back'},rows)?.id,rows[0].id);
 assert.equal(relatedReferenceVideo({topic:'yoga',title:'Yoga for beginners'},rows),null);
});
test('Crossref day precision never enters rolling 24h article counts; reject partial, future, correction and invalid DOI',()=>{
 const s=referenceSources(enabled).find(s=>s.key==='scd30-research:yoga');
 const work={DOI:'10.1234/yoga.1',title:['Yoga practice and stress: a clinical study'],publisher:'Example Press',type:'journal-article',published:{'date-parts':[[2026,12,11]]}};
 const rows=parseResearchResponse({status:'ok',message:{items:[work,{...work,DOI:'10.1234/2',published:{'date-parts':[[2026,12]]}},{...work,DOI:'10.1234/3',published:{'date-parts':[[2026,12,12]]}},{...work,DOI:'10.1234/4','update-to':[{}]},{...work,DOI:'javascript:evil'}]}},s,now);
 assert.equal(rows.length,1);assert.equal(rows[0].publishedAt,null);assert.equal(rows[0].dateLabel,'2026-12-11');assert.equal(validReference(rows[0]),true);
});
test('partner feed accepts only opted-in author and direct unlabeled posts',()=>{
 const did='did:plc:abcdefghijklmnopqrstuvwx';
 const s=referenceSources({...enabled,NEWS_SCD30_BLUESKY_PARTNERS:'yoga|'+did}).find(s=>s.format==='social');
 const post={uri:'at://'+did+'/app.bsky.feed.post/abc',author:{did,handle:'partner.example'},indexedAt:'2026-12-11T11:00:00Z',record:{$type:'app.bsky.feed.post',createdAt:'2026-12-11T10:00:00Z',text:'Yoga practice and mindful movement today'}};
 const rows=parseSocialResponse({feed:[{post},{post:{...post,author:{did:'other'}}},{post:{...post,labels:[{}]}},{post,reason:{}}]},s,now);
 assert.equal(rows.length,1);assert.equal(validReference(rows[0]),true);
});
test('reference lanes survive 30 days with persisted last-attempt state and an isolated provider outage',()=>{
 const sources=referenceSources({...enabled,NEWS_SCD30_VIDEO_KEYS:VIDEO_CHANNELS.map(s=>s.key.slice('scd30-video:'.length)).join(',')});
 const state=new Map(),counts=new Map();
 for(let at=+now;at<+now+30*DAY;at+=15*60000){
  const due=dueReferenceSources(sources,[...state.values()],new Date(at));
  assert.equal(new Set(due.map(s=>s.format)).size,due.length);
  for(const s of due){
   counts.set(s.key,(counts.get(s.key)||0)+1);
   const fail=s.format==='video'&&at<+now+DAY;
   state.set(s.key,{key:s.key,lastAttemptAt:new Date(at),retryUntil:fail?new Date(at+2*H):null,lastError:fail?'HTTP 429':null});
  }
 }
 for(const s of sources)assert.ok((counts.get(s.key)||0)>60,s.key);
 assert.ok(retryDeadline('HTTP 429','86400',now,1)>=+now+DAY);
});
test('30-day adaptive text planner: every topic served, low accepted yield does not starve active source',()=>{
 const topics=['astrology','jyotish','astronomy','tarot','yoga','meditation','vedic','self-development'];
 const rss=Array.from({length:64},(_,i)=>({key:'fixture-'+i,name:'Fixture '+i,url:'https://source'+i+'.example/feed',hint:topics[i%8],kind:'news',allowSnippet:false}));
 const coverage=topics.map(topic=>({topic,deficit:5,archiveDeficit:0,total:0}));
 const states=new Map(),counts=new Map(),raw=new Map(rss.map(s=>[s.key,7]));
 for(let at=+now;at<+now+30*DAY;at+=15*60000){
  const plan=buildAdaptiveDiscoveryPlan({rss,gdelt:[],disabled:[]},coverage,[...states.values()],new Map(),new Map(),0,new Date(at),raw,new Map());
  assert.ok(plan.length<=12);
  for(const j of plan){states.set(j.key,{sourceKey:j.key,createdAt:new Date(at),status:'ok',accepted:0,candidates:7,duplicates:0});counts.set(j.key,(counts.get(j.key)||0)+1);}
 }
 assert.equal(counts.size,rss.length);for(const count of counts.values())assert.ok(count>100);
});

test('live SCD30 regression: WebSub service stub is not a channel feed; actual uploads path and raw counts',()=>{
 const source=VIDEO_CHANNELS.find(s=>s.key==='scd30-video:krs');
 const stub='<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><link rel="hub" href="http://pubsubhubbub.appspot.com"/><link rel="self" href="https://www.youtube.com/xml/feeds/videos.xml"/><title>YouTube video feed</title></feed>';
 assert.throws(()=>inspectVideoFeed(stub,source,now),/unverified empty Atom feed/);
 assert.equal(videoFeedUrl(source.id),'https://www.youtube.com/feeds/videos.xml?channel_id='+source.id);
 const entry=(id,title,date)=>'<entry><yt:videoId>'+id+'</yt:videoId><yt:channelId>'+source.id+'</yt:channelId><title>'+title+'</title><published>'+date+'</published></entry>';
 const xml='<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015"><yt:channelId>'+source.id.slice(2)+'</yt:channelId>'+entry('kvLjKNpv-GA','Jupiter in the 11th house in Cancer','2026-12-11T06:59:12+00:00')+entry('hd-bytkmtyA','It starts today','2026-12-10T16:15:28+00:00')+entry('aaaaaaaaaaa','Jupiter in the 10th house in Gemini this week','2026-11-01T04:56:24+00:00')+'</feed>';
 const result=inspectVideoFeed(xml,source,now);
 assert.equal(result.parsed,3);assert.equal(result.raw7d,2);assert.equal(result.raw24h,1);
 assert.equal(result.rows.length,1);assert.equal(result.rows[0].id,'video:kvLjKNpv-GA');
 assert.equal(result.counts.editorial_or_topic_filter,1);assert.equal(result.counts.outside_7d,1);
 assert.equal(inspectVideoFeed('<feed><yt:channelId>'+source.id.slice(2)+'</yt:channelId></feed>',source,now).rows.length,0);
 assert.throws(()=>inspectVideoFeed('<feed><yt:channelId>wrong</yt:channelId></feed>',source,now),/channel mismatch/);
});

import {smartNewsTopic} from '../apps/api/src/news-domain.ts';
test('Oracle SCD30 observed missed titles have explicit narrow topic evidence',()=>{
 for(const [title,hint] of [["Hello Earth, Goodbye Earth. The Europa Clipper's Parting Shots of Our Planet",'astronomy'],['Moving from Child to Adolescent to Adult: Navigating Psychological Maturity in a Fractured World','self-development']]){
  assert.equal(smartNewsTopic({title,hint,curatedSource:true,url:'https://example.org/news',source:'Fixture',language:'en',publishedAt:now})?.primary,hint);
 }
});

test('YouTube credential gate isolates video from research; official API only, exact identity and original public date',async()=>{
 const source=VIDEO_CHANNELS.find(s=>s.key==='scd30-video:krs');
 assert.equal(youtubeKeyConfigured({}),false);
 assert.equal(referenceSources({...enabled,NEWS_YOUTUBE_API_KEY:''}).filter(s=>s.format==='video').length,0);
 assert.equal(referenceSources({...enabled,NEWS_YOUTUBE_API_KEY:''}).filter(s=>s.format==='research').length,4);
 const calls=[],key='fixture_key_not_a_real_credential',playlist='UU'+source.id.slice(2);
 const ids=['abcdefghijk','12345678901','22222222222','33333333333','44444444444','55555555555'];
 const item=(id,over={})=>({id,snippet:{channelId:source.id,title:'Jupiter in the 11th house in Cancer',publishedAt:'2026-12-11T12:00:00Z',liveBroadcastContent:'none',...over.snippet},status:{privacyStatus:'public',uploadStatus:'processed',...over.status}});
 const read=async(method,params,credential)=>{
  assert.equal(credential,key);calls.push(method);
  if(method==='channels'){assert.equal(params.id,source.id);return {items:[{id:source.id,contentDetails:{relatedPlaylists:{uploads:playlist}}}]};}
  if(method==='playlistItems'){assert.equal(params.playlistId,playlist);assert.equal(params.maxResults,'50');return {items:ids.map(videoId=>({contentDetails:{videoId},snippet:{publishedAt:'2026-12-11T18:00:00Z'}}))};}
  assert.equal(method,'videos');assert.equal(params.id,ids.join(','));
  return {items:[item(ids[0]),item(ids[1],{status:{privacyStatus:'private'}}),item(ids[2],{snippet:{channelId:'wrong'}}),item(ids[3],{snippet:{title:'Jupiter in the 11th house in Cancer this week',publishedAt:'2026-11-01T12:00:00Z'}}),item(ids[4],{snippet:{publishedAt:'2026-12-12T12:00:00Z'}})]};
 };
 const evidence=await fetchYouTubeEvidence(source,now,key,read);
 assert.deepEqual(calls,['channels','playlistItems','videos']);
 assert.equal(evidence.parsed,6);assert.equal(evidence.raw7d,1);assert.equal(evidence.raw24h,1);assert.equal(evidence.rows.length,1);
 assert.equal(evidence.rows[0].publishedAt.toISOString(),'2026-12-11T12:00:00.000Z');
 assert.equal(evidence.counts.unavailable_or_nonpublic,2);assert.equal(evidence.counts.identity_mismatch,1);assert.equal(evidence.counts.outside_7d,1);assert.equal(evidence.counts.future_date,1);
 await assert.rejects(fetchYouTubeEvidence(source,now,'',()=>{throw Error('must not call');}),/credentials unavailable/);
 await assert.rejects(fetchYouTubeEvidence(source,now,key,async()=>({items:[{id:'wrong'}]})),/channel mismatch/);
 const src=referenceSources({...enabled,NEWS_SCD30_VIDEO_KEYS:'krs,nasa'});
 const due=dueReferenceSources(src,[{key:source.key,lastAttemptAt:now,retryUntil:new Date(+now+12*H),lastError:'YouTube API HTTP 403'}],now);
 assert.ok(due.every(s=>s.format!=='video'));assert.ok(due.some(s=>s.format==='research'));
});

test('SCD34 leads are unique, gated, disabled by default and never treated as text approvals',()=>{
 const keys=SCD34_VIDEO_CHANNELS.map(s=>s.key.slice('scd34-video:'.length)).join(',');
 const research=SCD34_RESEARCH_SOURCES.map(s=>s.key.slice('scd34-research:'.length)).join(',');
 const settings={...enabled,NEWS_SCD34_VIDEO_KEYS:keys,NEWS_SCD34_RESEARCH_KEYS:research};
 assert.equal(referenceSources(settings).length,7);
 const active={...settings,NEWS_SCD34_EXPANSION_ENABLED:'1'};
 const rows=referenceSources(active);
 assert.equal(rows.length,7+SCD34_VIDEO_CHANNELS.length+SCD34_RESEARCH_SOURCES.length);
 assert.equal(new Set([...VIDEO_CHANNELS,...SCD34_VIDEO_CHANNELS].map(s=>s.id)).size,VIDEO_CHANNELS.length+SCD34_VIDEO_CHANNELS.length);
 assert.ok(SCD34_VIDEO_LEADS.every(s=>/^UC[A-Za-z0-9_-]{22}$/.test(s.id)&&s.url==='https://www.youtube.com/channel/'+s.id));
 assert.ok(rows.filter(s=>s.format==='video').every(s=>s.interval===SCD34_VIDEO_INTERVAL_MS));
 assert.ok(!referenceSources({...active,NEWS_YOUTUBE_API_KEY:''}).some(s=>s.format==='video'));
 assert.ok(!referenceSources({...active,NEWS_SCD30_RESEARCH_ENABLED:'0'}).some(s=>s.format==='research'));
 assert.ok(!referenceSources({...active,NEWS_SOURCE_DISABLED_KEYS:SCD34_VIDEO_CHANNELS[0].key}).some(s=>s.key===SCD34_VIDEO_CHANNELS[0].key));
 assert.ok(!selectedNewsSources({...active,NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SCD21_ADAPTIVE_ENABLED:'1'}).rss.some(s=>SCD34_TEXT_LEADS.some(l=>l.key===s.key)));
});
test('SCD34 capacity: 100 synthetic video channels served at four-hour interval; other lanes independent',()=>{
 const video=Array.from({length:100},(_,i)=>({...VIDEO_CHANNELS[0],key:'fixture:'+i,interval:SCD34_VIDEO_INTERVAL_MS}));
 const research=referenceSources(enabled).filter(s=>s.format==='research');
 const sources=[...video,...research],state=new Map(),counts=new Map();
 for(let at=+now;at<+now+14*DAY;at+=15*60000){
  const due=dueReferenceSources(sources,[...state.values()],new Date(at),SCD34_VIDEO_SLOTS);
  assert.ok(due.filter(s=>s.format==='video').length<=8);
  assert.ok(due.filter(s=>s.format==='research').length<=1);
  for(const s of due){
   const previous=state.get(s.key);
   if(previous)assert.ok(at-+previous.lastAttemptAt<=s.interval+15*60000,s.key);
   state.set(s.key,{key:s.key,lastAttemptAt:new Date(at),retryUntil:null});
   counts.set(s.key,(counts.get(s.key)||0)+1);
  }
 }
 assert.ok(video.every(s=>(counts.get(s.key)||0)>=80));
 assert.ok(research.every(s=>(counts.get(s.key)||0)>=55));
 assert.equal(dueReferenceSources(video,[],now,999).length,8);
 assert.equal(dueReferenceSources(video,[],now,NaN).length,1);
});
test('SCD34 provider failure does not suppress independent research or fan out requests',()=>{
 assert.ok(referenceProviderCooldown('YouTube API HTTP 403'));
 assert.ok(referenceProviderCooldown('HTTP 429'));
 assert.ok(referenceProviderCooldown('HTTP 503'));
 assert.ok(!referenceProviderCooldown('YouTube API channel mismatch'));
 const src=[...SCD34_VIDEO_CHANNELS,...referenceSources(enabled).filter(s=>s.format==='research')];
 const states=[{key:SCD34_VIDEO_CHANNELS[0].key,lastAttemptAt:now,retryUntil:new Date(+now+H),lastError:'YouTube API HTTP 403'}];
 const due=dueReferenceSources(src,states,now,8);
 assert.ok(due.length&&due.every(s=>s.format==='research'));
});

test('SCD34 offline qualification: cross-source dedup, conflicts, day precision and unknown outcomes',()=>{
 const generatedAt='2026-12-12T12:00:00.000Z';
 const item={id:'a'.repeat(64),format:'text',topic:'yoga',dateLabel:'2026-12-12T10:00:00.000Z',precision:'instant'};
 const row=(key,format,qualifiedEvidence,status='ok')=>({key,format,qualifiedEvidence,status});
 const batch=(results,at=generatedAt)=>({schemaVersion:2,generatedAt:at,results});
 const result=summarizeQualification([batch([row('a','text',[item]),row('b','text',[item]),row('c','text',[],'error'),row('d','research',[{...item,id:'b'.repeat(64),format:'research',dateLabel:'2026-12-12',precision:'day'}])]),batch([row('old','text',[item])],'2026-12-10T11:00:00.000Z')]);
 assert.equal(result.olderReportsExcluded,1);
 assert.equal(result.byFormat.text.uniqueQualified7d,1);
 assert.equal(result.byFormat.text.duplicateRows,1);
 assert.equal(result.byFormat.text.uniquePublisherDated24h,1);
 assert.equal(result.byFormat.research.uniqueDayDated7d,1);
 assert.equal(result.byFormat.research.uniquePublisherDated24h,0);
 assert.equal(result.bySource.find(x=>x.key==='c').qualifiedWithinWindow,null);
 const conflicting=summarizeQualification([batch([row('a','text',[item]),row('b','text',[{...item,topic:'meditation'}])])]);
 assert.equal(conflicting.byFormat.text.conflictingIdentities,1);
 assert.equal(conflicting.byFormat.text.uniqueQualified7d,0);
 assert.throws(()=>summarizeQualification([batch([row('a','text',[{...item,dateLabel:'2026-12-13T00:00:00.000Z'}])])]),/future/);
 assert.throws(()=>summarizeQualification([{generatedAt,results:[]}]),/schema/);
 const video=summarizeQualification([batch([row('video-a','video',[{...item,format:'video'}]),row('video-b','video',[{...item,format:'video'}])])]);
 assert.equal(video.byFormat.video,null);assert.ok(video.bySource.every(s=>s.qualifiedWithinWindow===null));
});

test('SCD34 stability: missing days, partial days and old watchdog cannot appear healthy',()=>{
 assert.equal(stabilityTrend([5,5,null],[10,10,10,10,10,10,10],5,2).state,'insufficient_history');
 assert.equal(stabilityTrend([4,6,5],[10,10,10,10,10,10,10],5,2).state,'declining');
 assert.equal(stabilityTrend([4,4,4],[4,4,4,4,4,4,4],5,2).state,'below_target');
 assert.equal(stabilityTrend([5,6,5],[5,5,5,5,5,5,5],5,2).state,'stable');
 const day='2026-12-10',start=kyivNewsDayStart(new Date(day+'T12:00:00Z'));
 const row={day,topic:'yoga',firstRunAt:new Date(+start+30*60000),lastRunAt:new Date(+start+DAY-30*60000),runs:47,visibleBoth:5,candidateCount:12,videoCurrent:8,researchCurrent:2,socialCurrent:0};
 assert.equal(sufficientlyObservedDay(row,day),true);
 assert.equal(sufficientlyObservedDay({...row,runs:2},day),false);
 assert.equal(sufficientlyObservedDay({...row,firstRunAt:new Date(+start+5*H)},day),false);
 const rolling=Object.fromEntries(TOPICS.map(t=>[t,5]));
 const daily=Array.from({length:10},(_,i)=>{
  const d=new Date(Date.parse('2026-12-11T12:00:00Z')-(10-i)*DAY).toISOString().slice(0,10),s=kyivNewsDayStart(new Date(d+'T12:00:00Z'));
  return TOPICS.map(topic=>({...row,day:d,topic,firstRunAt:new Date(+s+30*60000),lastRunAt:new Date(+s+DAY-30*60000),visibleBoth:i<7?10:5}));
 }).flat();
 const status=newsStability(daily,rolling,[],[],now);
 assert.equal(status.global.rolling24h,40);assert.equal(status.global.trend.state,'declining');assert.equal(status.watchdog,'stale');
 assert.equal(newsStability(daily.slice(1),rolling,[],[],now).global.trend.state,'insufficient_history');
 assert.equal(newsStability([],{},[],[],now).global.rolling24h,null);
 assert.equal(newsStability([],{},[],[],now).watchdog,'unobserved');
});
test('SCD34 stability: source states distinguish outage, cooldown, silence and missing measurements',()=>{
 const source={key:'fixture',topic:'yoga',format:'text',interval:6*H,reserve:true};
 const state={key:source.key,lastAttemptAt:new Date(+now-H),lastSuccessAt:new Date(+now-H),lastPublisherDate:new Date(+now-DAY),retryUntil:null,lastStatus:'ok',failureStreak:0};
 assert.equal(sourceContinuity(source,undefined,now).status,'unobserved');
 assert.equal(sourceContinuity(source,state,now).status,'ok');
 assert.equal(sourceContinuity(source,{...state,lastPublisherDate:new Date(+now-8*DAY)},now).status,'quiet');
 assert.equal(sourceContinuity(source,{...state,lastAttemptAt:new Date(+now-8*H)},now).status,'overdue');
 assert.equal(sourceContinuity(source,{...state,retryUntil:new Date(+now+H),lastStatus:'error'},now).status,'cooldown');
 assert.equal(sourceContinuity(source,{...state,lastStatus:'error'},now).status,'error');
 assert.equal(sourceContinuity(source,{...state,lastSuccessAt:null},now).status,'no_recent_success');
 assert.equal(sourceContinuity(source,{...state,lastPublisherDate:null},now).status,'undated');
 assert.equal(sourceContinuity(source,{...state,lastStatus:'empty'},now).status,'empty');
 assert.equal(sourceContinuity({...source,format:'research'},{...state,lastPublisherDate:null},now).status,'ok');
});
test('SCD34 reserve: explicit rights-reviewed keys only, no hidden source admission',()=>{
 const settings={NEWS_SCD30_ENABLED:'1',NEWS_SCD34_EXPANSION_ENABLED:'1',NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SCD21_ADAPTIVE_ENABLED:'1',NEWS_SCD34_RESERVE_TEXT_KEYS:'scd21-todaysjourneytarot-com,scd21-askastrology-com,scd21-dailygalaxy-com,unknown,scd34-jpl-news'};
 const active=selectedNewsSources(settings).rss;
 assert.ok(active.some(s=>s.key==='scd21-todaysjourneytarot-com'&&s.reserve&&!s.allowSnippet));
 assert.ok(active.some(s=>s.key==='scd34-jpl-news'&&s.reserve&&!s.allowSnippet));
 assert.ok(!active.some(s=>['scd21-askastrology-com','scd21-dailygalaxy-com','unknown'].includes(s.key)));
 assert.ok(!selectedNewsSources({...settings,NEWS_SCD34_EXPANSION_ENABLED:'0'}).rss.some(s=>s.reserve));
 assert.ok(!selectedNewsSources({...settings,NEWS_SOURCE_DISABLED_KEYS:'scd34-jpl-news'}).rss.some(s=>s.key==='scd34-jpl-news'));
 assert.equal(selectedNewsSources({...settings,NEWS_SCD21_APPROVED_SOURCE_KEYS:'scd21-todaysjourneytarot-com'}).rss.filter(s=>s.key==='scd21-todaysjourneytarot-com').length,1);
 assert.ok(!selectedNewsSources({...settings,NEWS_SCD34_RESERVE_TEXT_KEYS:Array.from({length:25},(_,i)=>'fixture-'+i).join(',')}).rss.some(s=>s.reserve));
});
test('SCD34 long-running planner: warm reserve stays checked after primary failures and restarts',()=>{
 const rss=Array.from({length:96},(_,i)=>({key:'resilience-'+i,name:'Fixture '+i,url:'https://resilience'+i+'.example/feed',hint:TOPICS[i%8],allowSnippet:false,kind:'news',reserve:i>=64}));
 const states=new Map(),lastHealthy=new Map(),attempts=new Map(),discoveredByDay=new Map();
 const raw=new Map(rss.map((s,i)=>[s.key,i<32?14:0]));
 const failing=rss.slice(0,16);
 for(let at=+now;at<+now+30*DAY;at+=15*60000){
  const coverage=TOPICS.map(topic=>({topic,deficit:at<+now+7*DAY?0:5,archiveDeficit:0,total:100}));
  // Simulate persistent state reload, not a process-local queue.
  const history=[...states.values()],retry=new Map(history.filter(s=>s.retryUntil>at).map(s=>[s.sourceKey,s.retryUntil]));
  const plan=buildAdaptiveDiscoveryPlan({rss,gdelt:[],disabled:[]},coverage,history,new Map(),retry,0,new Date(at),raw,new Map());
  assert.ok(plan.length<=12);
  for(const j of plan){
   assert.ok(!retry.has(j.key));
   const fail=at>=+now+7*DAY&&at<+now+10*DAY&&failing.some(s=>s.key===j.key);
   states.set(j.key,{sourceKey:j.key,createdAt:new Date(at),status:fail?'error':'ok',accepted:0,candidates:0,duplicates:0,retryUntil:fail?at+12*H:0});
   attempts.set(j.key,(attempts.get(j.key)||0)+1);
   if(!fail){
    const last=lastHealthy.get(j.key);if(j.source.reserve&&last)assert.ok(at-last<=7*H,j.key);lastHealthy.set(j.key,at);
    // Synthetic independent daily supply, not a claim about actual publishers.
    // Count a source's dated item once, only if checked after publication that day.
    const day=Math.floor((at-+now)/DAY),offset=(at-+now)%DAY,index=rss.findIndex(s=>s.key===j.key);
    if(offset>=((index%12)+1)*30*60000){
     const key=day+':'+j.topic,ids=discoveredByDay.get(key)||new Set();ids.add(j.key);discoveredByDay.set(key,ids);
    }
   }
  }
 }
 assert.ok(rss.every(s=>(attempts.get(s.key)||0)>40));
 assert.ok(rss.filter(s=>s.reserve).every(s=>(attempts.get(s.key)||0)>=110));
 assert.ok(failing.every(s=>lastHealthy.get(s.key)>+now+10*DAY));
 // Eight independently supplied topics retain the minimum five distinct
 // discoveries per synthetic day even during a 3-day primary-source outage.
 // This checks scheduler resilience, not filtering, translation or live output.
 for(let day=1;day<30;day++)for(const topic of TOPICS)assert.ok((discoveredByDay.get(day+':'+topic)?.size||0)>=5,day+':'+topic);
});

test('SCD36: staged video credentials do not activate collection or public exposure before provider approval',()=>{
 assert.equal(referenceSources(enabled).filter(s=>s.format==='video').length,3);
 assert.equal(runtimeReferenceSources(enabled).filter(s=>s.format==='video').length,0);
 assert.equal(runtimeReferenceSources(enabled).filter(s=>s.format==='research').length,4);
 assert.equal(runtimeReferenceSources({...enabled,NEWS_YOUTUBE_PUBLIC_APPROVED:'1'}).filter(s=>s.format==='video').length,3);
 assert.equal(runtimeReferenceSources({...enabled,NEWS_YOUTUBE_PUBLIC_APPROVED:'1',NEWS_YOUTUBE_API_KEY:''}).filter(s=>s.format==='video').length,0);
 assert.equal(runtimeReferenceSources({...enabled,NEWS_YOUTUBE_PUBLIC_APPROVED:'1',NEWS_SCD30_ENABLED:'0'}).length,0);
});

test('SCD38: YouTube polling status is own operational telemetry, not aggregate video metrics',()=>{
 const source={key:'scd34-video:fixture',topic:'yoga',format:'video',interval:6*H};
 const state={key:source.key,lastAttemptAt:new Date(+now-H),lastSuccessAt:new Date(+now-H),lastPublisherDate:new Date(+now-8*DAY),retryUntil:null,lastStatus:'ok',failureStreak:0};
 const result=sourceContinuity(source,state,now);assert.equal(result.status,'ok');assert.equal(result.lastPublisherDate,null);
 const report=newsStability([],{},[source],[state],now);assert.equal(report.referenceStockTrends.video,null);assert.equal(report.sourceCounts.video.ok,1);
});


test('NEWS4 supply-first probes previously unobserved approved feeds without bypassing provider cooldown and preserves primary polling priority',()=>{
 const rss=TOPICS.map(topic=>({key:topic,name:topic,hint:topic,url:'https://'+topic+'.example.org/feed/',kind:'news',allowSnippet:false}));
 const sources={rss,gdelt:[],disabled:[]};
 const coverage=TOPICS.map(topic=>({topic,deficit:5,archiveDeficit:70,total:70}));
 const hist=rss.map(s=>({sourceKey:s.key,createdAt:new Date(+now-2*H),status:'ok',accepted:0,candidates:10,duplicates:0}));
 const options={observedKeys:new Set(['jyotish'])};
 const plan=buildAdaptiveDiscoveryPlan(sources,coverage,hist,new Map(),new Map([['yoga',+now+H]]),0,now,new Map(),new Map(),new Map(),options);
 assert.equal(plan.some(x=>x.key==='jyotish'),false,'already observed and normal interval not due');
 assert.equal(plan.some(x=>x.key==='yoga'),false,'cooldown wins');
 assert.equal(plan.filter(x=>!x.page).length,6);
 assert.equal(plan.some(x=>x.page),false);
 const recent=hist.map(s=>({...s,createdAt:new Date(+now-30*60000)}));
 assert.equal(buildAdaptiveDiscoveryPlan(sources,coverage,recent,new Map(),new Map(),0,now,new Map(),new Map(),new Map(),options).length,0,'no immediate re-poll');
});

test('NEWS4 evergreen video admission preserves original dates and excludes expired predictions',()=>{
 const s=VIDEO_CHANNELS.find(s=>s.key==='scd30-video:adriene');
 const entry=(id,title)=>'<entry><yt:videoId>'+id+'</yt:videoId><yt:channelId>'+s.id+'</yt:channelId><title>'+title+'</title><published>2023-11-01T12:00:00Z</published></entry>';
 const data=inspectVideoFeed('<feed>'+entry('abcdefghijk','Gentle yoga practice for beginners')+entry('12345678901','Yoga workshop December 2023')+'</feed>',s,now);
 assert.equal(data.rows.length,1);assert.equal(data.raw7d,0);assert.equal(data.rows[0].dateLabel,'2023-11-01T12:00:00.000Z');
});
test('NEWS4 bounded archive fallback does not require all fresh deficits to be zero',async()=>{
 const {archivesAllowed}=await import('../apps/api/src/news/supply-policy.ts');
 const rows=TOPICS.map(topic=>({topic,deficit:5}));
 assert.equal(archivesAllowed(rows,{observedKeys:new Set(),coverageVerified:true}),true);
 assert.equal(archivesAllowed(rows,{observedKeys:new Set(),coverageVerified:false}),false);
 assert.equal(archivesAllowed(rows.slice(1),{observedKeys:new Set(),coverageVerified:true}),false);
});

test('NEWS4 recent but expired date-sensitive videos are not surfaced',()=>{
 const s=VIDEO_CHANNELS.find(s=>s.key==='scd30-video:adriene');
 const xml='<feed><entry><yt:videoId>abcdefghijk</yt:videoId><yt:channelId>'+s.id+'</yt:channelId><title>Yoga workshop December 8, 2026</title><published>2026-12-08T12:00:00Z</published></entry></feed>';
 assert.equal(inspectVideoFeed(xml,s,now).rows.length,0);
});

test('NEWS4 presentation rotates distinct video picks by Kyiv day and fills empty topic slots without fake dates',async()=>{
 const {selectVideoPicks}=await import('../apps/web/lib/news-video-picks.ts');
 const row=(id,topic,publisher)=>({id:'video:'+id,format:'video',url:'https://www.youtube.com/watch?v='+id,title:'Practice tutorial',publisher,topic,dateLabel:'2023-11-01T12:00:00Z',datePrecision:'instant'});
 const pool=[row('abcdefghijk','yoga','A'),row('12345678901','yoga','A'),row('22222222222','yoga','B'),row('33333333333','tarot','C'),row('44444444444','meditation','D')];
 const a=selectVideoPicks([...pool,pool[0]],undefined,'2026-12-13');
 assert.equal(a.length,5);assert.equal(new Set(a.map(x=>x.id)).size,5);assert.equal(new Set(a.slice(0,3).map(x=>x.topic)).size,3);
 assert.deepEqual(selectVideoPicks(pool,undefined,'2026-12-13'),selectVideoPicks(pool,undefined,'2026-12-13'));
 assert.notEqual(selectVideoPicks(pool,'yoga','2026-12-13')[0].id,selectVideoPicks(pool,'yoga','2026-12-14')[0].id);
 assert.ok(a.every(x=>x.dateLabel==='2023-11-01T12:00:00Z'));
});

test('NEWS4 timeless older video keeps original publication date; stale forecast is never promoted',()=>{
 const s=VIDEO_CHANNELS.find(s=>s.key==='scd30-video:adriene');
 const entry=(id,title)=>'<entry><yt:videoId>'+id+'</yt:videoId><yt:channelId>'+s.id+'</yt:channelId><title>'+title+'</title><published>2015-01-01T12:00:00Z</published></entry>';
 const rows=inspectVideoFeed('<feed>'+entry('abcdefghijk','Gentle yoga practice for beginners')+entry('12345678901','Yoga workshop January 2015')+'</feed>',s,now).rows;
 assert.equal(rows.length,1);assert.equal(rows[0].dateLabel,'2015-01-01T12:00:00.000Z');
});

test('NEWS4 productive expansion is explicit, metadata-only and never bypasses blocked/discovery-only sources',async()=>{
 const {selectedNewsSources,isScd21Feed,NEWS4_TEXT_CANDIDATES}=await import('../apps/api/src/news-sources.ts');
 const base={NEWS_SCD30_ENABLED:'1',NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SCD21_ADAPTIVE_ENABLED:'1'};
 assert.equal(selectedNewsSources(base).rss.some(s=>s.key.startsWith('news4-exp-')),false);
 const keys=[...NEWS4_TEXT_CANDIDATES.map(s=>s.key),'news4-exp-science-spirituality','news4-exp-hindustan-kundali'].join(',');
 const rows=selectedNewsSources({...base,NEWS4_APPROVED_TEXT_KEYS:keys,NEWS_SOURCE_DISABLED_KEYS:'news4-exp-kino-yoga'}).rss.filter(s=>s.key.startsWith('news4-exp-'));
 assert.equal(rows.length,8);assert.ok(rows.every(s=>isScd21Feed(s.key)&&!s.allowSnippet));
 assert.ok(!rows.some(s=>s.key.includes('science')||s.key.includes('hindustan')||s.key.includes('kino')));
});
test('NEWS4 forum links use own topic labels, exact public identity, original date and no copied user text',async()=>{
 const {FORUM_RULES,forumSource,parseForumLinks}=await import('../apps/api/src/news/forum-links.ts');
 const {validReference}=await import('../apps/web/lib/news-public.ts');
 const {discussionPicks}=await import('../apps/web/lib/news-discussions.ts');
 const source=forumSource(FORUM_RULES[0]);
 const question={question_id:1234,title:'How can concentration during meditation improve?',link:'https://buddhism.stackexchange.com/questions/1234/example',creation_date:Math.floor(+now/1000)-1000,is_answered:true,tags:['meditation-concentration'],owner:{display_name:'DO NOT COPY'},body:'DO NOT COPY'};
 const rows=parseForumLinks({items:[question,{...question,question_id:2345,link:'https://evil.example/questions/2345/example'},{...question,question_id:3456,link:'https://buddhism.stackexchange.com/questions/3456/example',closed_date:1}],quota_remaining:100},source,now);
 assert.equal(rows.length,1);assert.equal(rows[0].title,'Concentration in meditation');assert.equal(rows[0].url,'https://buddhism.stackexchange.com/questions/1234');assert.equal(+rows[0].publishedAt,question.creation_date*1000);assert.ok(!JSON.stringify(rows).includes('DO NOT COPY'));assert.ok(validReference(rows[0]));
 assert.equal(discussionPicks('meditation',rows)[0].label.uk,'Концентрація під час медитації');
 assert.throws(()=>parseForumLinks({items:[],backoff:60,quota_remaining:100},source,now),/retry after/);
 assert.throws(()=>parseForumLinks({items:[],quota_remaining:0},source,now),/rate limit/);
 const gated=referenceSources({...enabled,NEWS_STACKEXCHANGE_LINKS_ENABLED:'1'}).filter(s=>s.format==='forum');assert.equal(gated.length,FORUM_RULES.length);assert.ok(!referenceSources(enabled).some(s=>s.format==='forum'));
});

test('NEWS4 editorial order prefers established publisher hosts, preserves topical diversity and never discards reserve',async()=>{
 const {editorialSourceTier}=await import('../apps/api/src/news-sources.ts');
 const {editorialPortalOrder}=await import('../apps/api/src/news-portal-policy.ts');
 const make=(id,url,topic,relevance)=>({id,url,topic,relevance,source:'Publisher',publishedAt:new Date(+now-3600000),publishedAccuracy:'published',tags:[]});
 const a=make('a','https://science.nasa.gov/a','astronomy',25),b=make('b','https://biddytarot.com/a','tarot',12),c=make('c','https://independent.example/a','yoga',999),d=make('d','https://science.nasa.gov/b','astronomy',30),e=make('e','https://science.nasa.gov/c','astronomy',40);
 assert.equal(editorialSourceTier({...a,url:'https://science.nasa.gov.evil.example/a'}),'reserve');
 assert.equal(editorialSourceTier({...c,source:'NASA Science'}),'reserve');
 assert.equal(editorialSourceTier(a),'primary');
 const sorted=editorialPortalOrder([c,a,b,d,e],true,+now);assert.equal(sorted.length,5);assert.equal(sorted.at(-1).id,'c');assert.ok(sorted.slice(0,2).some(x=>x.id==='b'));assert.ok(sorted.indexOf(a)>sorted.indexOf(b));
});


test('NEWS5 recent video wins over rotated archive; full topic pool remains accessible',async()=>{
 const {selectVideoPicks}=await import('../apps/web/lib/news-video-picks.ts');
 const pool=Array.from({length:14},(_,i)=>({id:'video:'+i,format:'video',topic:'yoga',publisher:'P'+i,title:'Yoga practice',dateLabel:i===0?'2026-12-12T12:00:00Z':'2018-01-01T12:00:00Z'}));
 const all=selectVideoPicks(pool,'yoga','2026-12-13');
 assert.equal(all.length,14);assert.equal(all[0].id,'video:0');
 assert.equal(selectVideoPicks(pool,undefined,'2026-12-13').length,8);
 assert.equal(new Set(all.map(x=>x.id)).size,14);
});


test('NEWS5 curated natal-placement tutorial can be old, never an expired forecast',()=>{
 const source=VIDEO_CHANNELS.find(s=>s.key==='scd30-video:krs');
 const entry=(id,title)=>'<entry><yt:videoId>'+id+'</yt:videoId><yt:channelId>'+source.id+'</yt:channelId><title>'+title+'</title><published>2016-11-01T04:56:24+00:00</published></entry>';
 const xml='<feed><yt:channelId>'+source.id.slice(2)+'</yt:channelId>'+entry('aaaaaaaaaaa','Jupiter in the 10th house in Gemini')+entry('bbbbbbbbbbb','Jupiter in the 10th house in Gemini this week')+'</feed>';
 const result=inspectVideoFeed(xml,source,now);
 assert.equal(result.rows.length,1);assert.equal(result.rows[0].id,'video:aaaaaaaaaaa');
 assert.equal(result.rows[0].publishedAt.toISOString(),'2016-11-01T04:56:24.000Z');
 assert.equal(result.raw7d,0);assert.equal(result.counts.outside_7d,1);
});
