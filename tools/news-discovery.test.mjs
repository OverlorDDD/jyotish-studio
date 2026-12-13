import test from 'node:test';
import assert from 'node:assert/strict';
import {editorialDecision,publisherDomain,parseXml,classify,safeImageUrl} from '../apps/api/src/news-domain.ts';
import {parseArticleMeta} from '../apps/api/src/news-metadata.ts';
test('publisher discovery works for independent mainstream publishers and canonical domains',()=>{
 assert.equal(publisherDomain('https://www.guardian.example/culture/tarot?utm_source=x'),'guardian.example');
 assert.equal(publisherDomain('https://127.0.0.1/secret'),null);
 const item={url:'https://daily.example.com/culture/tarot',title:'Tarot symbolism in contemporary cultural practice',publishedAt:new Date(),source:'Daily',language:'en'};
 assert.equal(classify(item)?.topic,'tarot');
});
test('hostile commentary rejected; neutral astrology news accepted; uncertain opinion needs review',()=>{
 assert.equal(editorialDecision('Astrology is a pseudoscience: why horoscopes are nonsense'),'REJECT');
 assert.equal(editorialDecision('Debunking tarot myths and debunking astrology'),'REJECT');
 assert.equal(editorialDecision('The problem with horoscopes and how people read them'),'REVIEW');
 assert.equal(editorialDecision('A new exhibition explores the symbolism of Tarot cards'),'ACCEPT');
});
test('publisher metadata yields factual preview information without article body scraping',()=>{
 const html='<head><meta property="og:description" content="A museum opened an exhibition exploring the history of Tarot iconography and its role in contemporary culture.">'+
  '<meta property="og:image" content="/assets/tarot-card.jpg"><meta name="description" content="Other"></head><body>FULL ARTICLE TEXT NOT COLLECTED</body>';
 const result=parseArticleMeta(html,'https://culture.example.org/stories/tarot');
 assert.match(result.description,/museum opened/);
 assert.equal(result.imageUrl,'https://culture.example.org/assets/tarot-card.jpg');
 assert.doesNotMatch(result.description,/FULL ARTICLE/);
});
test('unlicensed RSS previews are kept only as thumbnails, never as licensed images',()=>{
 const xml='<rss><channel><item><title>Yoga practice connects mindful movement and breath</title><link>https://magazine.example.com/yoga</link><pubDate>Mon, 26 Oct 2026 10:00:00 GMT</pubDate><enclosure url="https://cdn.magazine.example.com/images/yoga.webp" type="image/webp"/></item></channel></rss>';
 const c=parseXml(xml,'Magazine')[0];
 assert.ok(c.imageFeedPreview);
 const stored=classify(c);
 // Stored as the publisher preview; no licence is invented for it.
 assert.equal(stored?.imageUrl,'https://cdn.magazine.example.com/images/yoga.webp');
 assert.equal(safeImageUrl(stored.imageUrl,''),null,'not licensed: served only as a thumbnail');
});


// SCD deterministic acceptance: independent from wall clock, database and Azure.
import {smartNewsTopic,smartEvergreen,TOPICS as SCD_TOPICS} from '../apps/api/src/news-domain.ts';
import {archiveFeedUrl,selectedNewsSources as scdSources,headlineOnlyNewsSource} from '../apps/api/src/news-sources.ts';
import {buildDiscoveryPlan,discoveryTarget,estimatedArticleChars,probeGrowthSources} from '../apps/api/src/news-smart-discovery.ts';
test('SCD headline evidence keeps growth separate from meditation and rejects unrelated content',()=>{
 const now=new Date('2026-12-01T12:00:00Z');
 const item=(title,description='',hint)=>({url:'https://example.org/story',title,description,hint,source:'Fixture',language:'en',publishedAt:now,smartDiscovery:true,curatedSource:Boolean(hint),publishedAccuracy:'published'});
 const cases=[
  ['How to set healthy boundaries','Mindfulness meditation can help.','self-development','self-development'],
  ['How to build habits that last','Yoga and mindfulness in everyday life.','self-development','self-development'],
  ['A guide to meditation for concentration','Personal growth and habits.','meditation','meditation'],
  ['Understanding the Navamsa chart','Astrology and relationships.','jyotish','jyotish'],
  ['Meaning of the Queen of Cups','Symbolism and reflection.','tarot','tarot'],
  ['Yoga asana practice for beginners','Confidence and personal growth.','yoga','yoga'],
  ['The Bhagavad Gita and self-awareness','Meditation and practice.','vedic','vedic'],
  ['Understanding a natal chart','Planets and houses.','astrology','astrology'],
  ['A telescope discovers new exoplanets','Astronomy and stars.','astronomy','astronomy'],
  ['Understanding the Vimshottari dasha','Natal chart interpretation.',undefined,'jyotish'],
  ['Football league transfers announced','Personal growth and mindfulness.',undefined,null],
  ['A meditation practice for emotional resilience','Mindfulness exercises.','self-development','meditation'],
  ['Vedic astrology: understanding the lagna','Birth chart meanings.','astrology','jyotish'],
  ['Book your tarot reading now','Special limited offer.','tarot',null]
 ];
 for(const [title,desc,hint,expected] of cases)assert.equal(smartNewsTopic(item(title,desc,hint))?.primary??null,expected,title);
 const evergreen={...item('How to build healthy boundaries','Personal growth.','self-development'),publishedAt:new Date('2026-05-01T12:00:00Z')};
 assert.ok(smartEvergreen(evergreen,now.getTime()));
 assert.equal(smartEvergreen({...evergreen,title:'Weekly horoscope forecast'},now.getTime()),false);
 assert.equal(smartEvergreen({...evergreen,publishedAccuracy:'observed'},now.getTime()),false);
 assert.equal(smartEvergreen({...evergreen,publishedAt:new Date('2024-05-01T12:00:00Z')},now.getTime()),true);
 assert.equal(smartEvergreen({...evergreen,publishedAt:new Date('2018-05-01T12:00:00Z')},now.getTime()),true);
});
test('SCD plans bounded deficit-first scans, fair rotation, cooldown and durable archive pages',()=>{
 const now=new Date('2026-12-01T12:00:00Z'),ms=now.getTime();
 const sources=scdSources({NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_BALANCED_SOURCES_ENABLED:'1'});
 assert.ok(sources.rss.length>21);
 assert.ok(sources.rss.filter(s=>s.hint==='self-development').length>=5);
 assert.ok(sources.gdelt.some(x=>x[2]==='self-development'));
 assert.equal(scdSources({}).rss.some(s=>s.key==='positivity-blog'),false);
 assert.equal(scdSources({NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SOURCE_DISABLED_KEYS:'positivity-blog'}).rss.some(s=>s.key==='positivity-blog'),false);
 const coverage=SCD_TOPICS.map(topic=>({topic,total:topic==='self-development'?0:20,deficit:topic==='self-development'?15:2}));
 const hist=sources.rss.map(s=>({sourceKey:s.key,createdAt:new Date(ms-45*60000),status:'ok',accepted:1,candidates:8,duplicates:7}));
 const plan=buildDiscoveryPlan(sources,coverage,hist,new Map(),new Map(),0,now,5000);
 assert.equal(plan[0].topic,'self-development');
 assert.ok(plan.filter(x=>!x.isGdelt&&!x.page).length<=12);
 assert.ok(plan.filter(x=>x.isGdelt).length<=1);
 assert.ok(plan.filter(x=>x.page).length<=2);
 const archive=plan.find(x=>x.page);
 assert.ok(archive&&new URL(archive.url).searchParams.get('paged')==='2');
 const persisted=new Map([[archive.key,ms-3*3600000]]);
 const next=buildDiscoveryPlan(sources,coverage,hist,persisted,new Map(),0,now,5000);
 assert.ok(!next.some(x=>x.key===archive.key));
 assert.ok(next.some(x=>x.source?.key===archive.source.key&&x.page===3));
 const blocked=buildDiscoveryPlan(sources,coverage,hist,new Map(),new Map([[archive.source.key,ms+3600000]]),ms+3600000,now,5000);
 assert.ok(!blocked.some(x=>x.source?.key===archive.source.key||x.isGdelt));
 const due=hist.map(x=>x.sourceKey==='earthsky'?{...x,createdAt:new Date(ms-4*3600000)}:x);
 assert.equal(buildDiscoveryPlan(sources,coverage,due,new Map(),new Map(),0,now,0)[0].key,'earthsky');
 assert.equal(buildDiscoveryPlan(sources,coverage,hist,new Map(),new Map(),0,now,0).some(x=>x.page),false);
 const src=sources.rss.find(x=>x.key==='positivity-blog');
 assert.ok(headlineOnlyNewsSource(src.url,src.name));
 assert.equal(archiveFeedUrl({...src,url:'https://example.org/feed'},2),null);
 assert.equal(archiveFeedUrl(src,100),null);
});
test('SCD budget sizing is bounded across all month lengths; cost is source-based',()=>{
 for(const [year,month,days] of [[2027,1,28],[2028,1,29],[2026,3,30],[2026,11,31]]){
  const now=new Date(Date.UTC(year,month,1));
  assert.equal(discoveryTarget(1800000,now,400),Math.min(80,Math.floor(1800000/days/400/8)));
  assert.ok(discoveryTarget(1800000,now,100000)<=80);
  assert.ok(discoveryTarget(1800000,now,100)>20);
 }
 const row={title:'How to build healthy boundaries',language:'en',feedDescription:null,summary:null,summaryKind:'no_context'};
 assert.equal(estimatedArticleChars(row),row.title.length);
});


test('SCD growth preflight accepts only real eligible RSS records and never follows cross-site redirects',async(t)=>{
 t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-01T12:00:00Z')});
 const calls=[];
 const xml='<rss><channel><item><title>How to set healthy boundaries</title><link>https://example.org/growth</link><pubDate>Mon, 30 Nov 2026 12:00:00 GMT</pubDate><description>Personal growth through reflection.</description></item></channel></rss>';
 const fetcher=async(url,options)=>{
  calls.push(String(url));assert.equal(options.redirect,'manual');
  if(calls.length===1)return new Response('',{status:302,headers:{location:'https://unexpected.example/feed'}});
  return new Response(xml,{status:200,headers:{'content-type':'application/rss+xml'}});
 };
 const probe=await probeGrowthSources(fetcher,{NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_BALANCED_SOURCES_ENABLED:'1'});
 assert.equal(probe.provenEligibleFeeds,2);
 assert.equal(calls.length,3);
 assert.ok(!calls.some(x=>x.includes('unexpected.example')));
 assert.ok(probe.results[0].status.includes('redirect refused'));
 assert.ok(probe.results.slice(1).every(x=>x.eligible===1));
});

import {scdEligibleDate,scdContentKind,kyivNewsDayStart,publisherThumbUrl,cleanPublisherExcerpt,expiredDatedEvent} from '../apps/api/src/news-domain.ts';
test('SCD2 rejects stale predictions; accepts educational archive without changing source date',()=>{
 const now=Date.parse('2026-12-02T13:00:00Z');
 const base={url:'https://example.org/story',title:'What is Panchanga and how to use it?',publishedAt:new Date('2024-06-15T08:00:00Z'),source:'Fixture',language:'en',hint:'jyotish',curatedSource:true,publishedAccuracy:'published',archiveOnly:true,smartDiscovery:true};
 assert.equal(scdContentKind(base,now),'evergreen');
 assert.equal(scdEligibleDate(base,now),true);
 assert.equal(base.publishedAt.toISOString(),'2024-06-15T08:00:00.000Z');
 assert.equal(scdEligibleDate({...base,title:'Full Moon in December 2024: What it means'},now),false);
 assert.equal(scdEligibleDate({...base,title:'Daily horoscope for December 1, 2026',archiveOnly:false,publishedAt:new Date('2026-12-01T23:00:00Z')},now),false);
 assert.equal(scdEligibleDate({...base,title:'Mercury transit in Scorpio',archiveOnly:false,publishedAccuracy:'observed',publishedAt:new Date(now-3600000)},now),false);
 assert.equal(scdEligibleDate({...base,title:'Unknown article about tarot',archiveOnly:true},now),false);
 assert.equal(expiredDatedEvent('Mercury transit on December 1, 2026',now),true);
 assert.equal(kyivNewsDayStart(new Date(now)).toISOString(),'2026-12-01T22:00:00.000Z');
 assert.equal(kyivNewsDayStart(new Date('2026-07-01T13:00:00Z')).toISOString(),'2026-06-30T21:00:00.000Z');
 assert.equal(smartNewsTopic({...base,title:'Ravi Pushya Yoga and its benefits',hint:'yoga'})?.primary,'jyotish');
 assert.equal(publisherThumbUrl('https://example.org/images/cropped-DGH-v1.6.png'),null);
 assert.equal(publisherThumbUrl('https://example.org/images/default-og.jpg'),null);
 assert.equal(cleanPublisherExcerpt('A factual source description. The post A factual headline first appeared on EarthSky.'),'A factual source description.');
});

test('SCD2 candidate sources require both smart discovery and explicit operator approval',async()=>{
 const {SCD2_CANDIDATE_FEEDS,selectedNewsSources}=await import('../apps/api/src/news-sources.ts');
 const keys=new Set(SCD2_CANDIDATE_FEEDS.map(x=>x.key));
 assert.ok(keys.size>=8);
 assert.equal(selectedNewsSources({NEWS_SMART_DISCOVERY_ENABLED:'1'}).rss.some(x=>keys.has(x.key)),false);
 assert.ok(selectedNewsSources({NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SCD2_APPROVED_SOURCE_KEYS:'saptarishis'}).rss.some(x=>x.key==='saptarishis'));
 assert.equal(selectedNewsSources({NEWS_SMART_DISCOVERY_ENABLED:'0',NEWS_SCD2_APPROVED_SOURCE_KEYS:'saptarishis'}).rss.some(x=>x.key==='saptarishis'),false);
 assert.equal(selectedNewsSources({NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SCD2_APPROVED_SOURCE_KEYS:'saptarishis',NEWS_SOURCE_DISABLED_KEYS:'saptarishis'}).rss.some(x=>x.key==='saptarishis'),false);
});

test('SCD2 weekly forecast uses original publication and explicit end date, never today as source date',()=>{
 const now=Date.parse('2026-12-02T13:00:00Z');
 const base={title:'Aquarius Weekly Horoscope | November 29th – December 6th',url:'https://example.org/forecast',source:'Fixture',language:'en',publishedAt:new Date('2026-11-29T02:53:48Z'),publishedAccuracy:'published',hint:'astrology',curatedSource:true};
 assert.equal(scdEligibleDate(base,now),true);
 assert.equal(scdEligibleDate({...base,archiveOnly:true},now),false);
 assert.equal(scdEligibleDate(base,Date.parse('2026-12-07T13:00:00Z')),false);
 assert.equal(scdEligibleDate({...base,publishedAt:new Date('2025-11-29T02:53:48Z')},now),false);
 assert.equal(scdEligibleDate({...base,title:'Numerology Weekly Horoscope 29 November-5 December 2026: Predictions For All Numbers'},now),true);
 assert.equal(scdEligibleDate({...base,title:'Weekly horoscope for November 30-December 6'},now),true);
 assert.equal(scdEligibleDate({...base,title:'Weekly horoscope for November 30-December 6',publishedAccuracy:'observed'},now),false);
});

/* SCD21 A/B regression: public eligibility, distinct locales, date provenance,
 * candidate-only registry, bounded network-policy decisions. */
import {measurePortalTopic,publicCoverageSnapshot} from '../apps/api/src/news-public-coverage.ts';
import {compareLatestPortalRows,portalEligible,PORTAL_CANDIDATE_LIMIT} from '../apps/api/src/news-portal-policy.ts';
import {validateCandidateRegistry,assessSourceFeed} from '../apps/api/src/news-source-qualification.ts';
import {publicV4,robotsPolicy,probeFeed} from './news-scd21-probe.mjs';
import {readFileSync as readScd21File} from 'node:fs';

test('SCD21 public coverage distinguishes confirmed, observed, own, archive and duplicate; UTC and Kyiv are separate',()=>{
 const now=new Date('2026-12-04T01:30:00Z');
 const row=(id,title,ageHours,extra={})=>({id,url:'https://publisher.example.org/'+id,title,titleUk:'Заголовок українською '+id,titleEn:null,
  topic:'astrology',language:'en',source:'Independent publisher',tags:['astrology'],publishedAccuracy:'published',
  publishedAt:new Date(now.getTime()-ageHours*3600000),discoveredAt:new Date(now.getTime()-1800000),summary:null,...extra});
 const first=row('a','Understanding the planets and houses in a natal chart',0.5);
 const second=row('b','A practical introduction to zodiac sign symbolism',2,{titleUk:null});
 const duplicate=row('c',first.title,1);
 const archive=row('d','A guide to traditional astrological symbolism',1000,{tags:['astrology','scd:evergreen-v2']});
 const observed=row('e','An introduction to planetary aspects',1,{publishedAccuracy:'observed'});
 const own=row('f','The winter sky and the planets this month',1,{source:'Galaxiora Astronomical Calendar'});
 const stale=row('g','Daily horoscope for December 2, 2026',48);
 const future=row('h','Exploring historical astronomical charts',-1);
 assert.equal(portalEligible(stale,now.getTime()),false);
 assert.ok(compareLatestPortalRows(first,duplicate)<0);
 const m=measurePortalTopic([second,duplicate,first,archive,observed,own,stale,future],now);
 assert.deepEqual([m.freshUk,m.freshEn,m.freshBoth,m.freshEither,m.evergreen,m.original,m.pendingTranslation],[1,2,1,2,1,1,1]);
 assert.equal(m.freshToday,1);assert.equal(m.freshTodayKyiv,2);
});
test('SCD21 shadow snapshot reads same candidate windows, reports unknowns as null, never mutates database',async()=>{
 const queries=[],now=new Date('2026-12-04T01:30:00Z');
 const db={newsArticle:{findMany:async args=>{queries.push(args);return [];}}};
 const r=await publicCoverageSnapshot(db,now,{spent:123,limit:500});
 assert.equal(queries.length,16);
 for(const q of queries){assert.equal(q.take,PORTAL_CANDIDATE_LIMIT);assert.equal(q.orderBy[1].id,'asc');}
 assert.equal(r.version,1);assert.equal(r.window,'rolling24h');assert.equal(r.fresh24h,0);
 assert.equal(r.translated24h,null);assert.equal(r.available24h,0);assert.equal(r.medianDelayMinutes,null);
 assert.equal(r.activeSources,null);assert.equal(r.translationBudgetUsed,123);
 assert.equal(Object.keys(r.categories).length,8);assert.equal(r.categories.yoga.freshDeficit,5);
});
test('SCD21 registry is bounded, distinct and never active by default',async()=>{
 const raw=JSON.parse(readScd21File(new URL('./news-scd21-candidates.json',import.meta.url),'utf8'));
 const rows=validateCandidateRegistry(raw.candidates),keys=new Set(rows.map(r=>r.key));
 assert.ok(rows.length>=180&&rows.length<=260);assert.equal(keys.size,rows.length);
 assert.equal(new Set(rows.map(r=>r.topic)).size,8);
 assert.equal(scdSources({NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_BALANCED_SOURCES_ENABLED:'1'}).rss.some(r=>keys.has(r.key)),false);
 assert.throws(()=>validateCandidateRegistry([rows[0],rows[0]]),/duplicate/);
 assert.throws(()=>validateCandidateRegistry([{...rows[0],url:'https://127.0.0.1/feed'}]),/invalid/);
 assert.throws(()=>validateCandidateRegistry([{...rows[0],url:'https://user:password@'+rows[0].publisher+'/feed'}]),/invalid/);
});
test('SCD21 source profile uses source dates, unique URLs and historical lower bounds',()=>{
 const now=Date.now(),date=hours=>new Date(now-hours*3600000).toUTCString();
 const item=(id,title,hours)=>'<item><title>'+title+'</title><link>https://example.org/'+id+'</link><pubDate>'+date(hours)+'</pubDate></item>';
 const xml='<rss><channel>'+item('a','Yoga asana practice for beginners',2)+item('a','Yoga asana practice for beginners',2)+item('b','Understanding the history of Hatha Yoga',240)+item('c','Yoga practice in daily life',-24)+'</channel></rss>';
 const source={key:'scd21-example-org',topic:'yoga',publisher:'example.org',url:'https://example.org/feed',provenance:'fixture'};
 const r=assessSourceFeed(source,xml,now);
 assert.equal(r.parsed,4);assert.equal(r.duplicates,1);assert.equal(r.future,1);
 assert.equal(r.fresh24h,1);assert.equal(r.fresh24hByActualTopic.yoga,1);
 assert.equal(r.potential7dByActualTopic.yoga,1);assert.equal(r.potential30dByActualTopic.yoga,2);
 const atom='<feed><entry><title>Yoga asana practice for beginners</title><link href="https://example.org/atom"/><updated>'+new Date(now-3600000).toISOString()+'</updated></entry></feed>';
 const o=assessSourceFeed(source,atom,now);assert.equal(o.observed,1);assert.equal(o.fresh24h,0);
});
test('SCD21 probe rejects internal IPs, honors robots and refuses cross-site redirects',async()=>{
 for(const ip of ['127.0.0.1','10.1.2.3','169.254.169.254','172.16.0.1','192.168.0.1','100.64.0.1','::1','192.0.2.1','224.0.0.1'])assert.equal(publicV4(ip),false,ip);
 assert.equal(publicV4('8.8.8.8'),true);
 assert.equal(robotsPolicy('User-agent: *\nDisallow: /private\nAllow: /private/feed$','/private/feed').allowed,true);
 assert.equal(robotsPolicy('User-agent: *\nDisallow: /private\nAllow: /private/feed$','/private/feed/more').allowed,false);
 assert.equal(robotsPolicy('User-agent: *\nDisallow: /\nUser-agent: GalaxioraNews\nAllow: /feed','/feed').allowed,true);
 const calls=[];
 const blocked=async url=>{calls.push(url);return {status:200,headers:{},body:'User-agent: *\nDisallow: /'};};
 await assert.rejects(probeFeed('https://example.org/feed',blocked),/robots disallowed/);assert.equal(calls.length,1);
 const redirected=async url=>url.endsWith('/robots.txt')?{status:404,headers:{},body:''}:{status:302,headers:{location:'https://other.example.org/feed'},body:''};
 await assert.rejects(probeFeed('https://example.org/feed',redirected),/cross-site/);
 const good=async url=>url.endsWith('/robots.txt')?{status:404,headers:{},body:''}:{status:200,headers:{},body:'<rss><channel></channel></rss>'};
 assert.equal((await probeFeed('https://example.org/feed',good)).finalUrl,'https://example.org/feed');
});

import {buildAdaptiveDiscoveryPlan,sourceIntervalMs,evergreenDailyLimit,scd21AdaptiveEnabled} from '../apps/api/src/news-adaptive-discovery.ts';
import {SCD21_QUALIFIED} from '../apps/api/src/news-scd21-qualified.ts';
test('SCD21 approved shortlist is separate from candidate registry; flag, approval and quarantine are required',()=>{
 const key=SCD21_QUALIFIED[0].key;
 assert.equal(scdSources({NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SCD21_APPROVED_SOURCE_KEYS:key}).rss.some(x=>x.key===key),false);
 const env={NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SCD21_ADAPTIVE_ENABLED:'1',NEWS_SCD21_APPROVED_SOURCE_KEYS:key+',not-in-registry'};
 assert.equal(scd21AdaptiveEnabled(env),true);assert.equal(scdSources(env).rss.filter(x=>x.key.startsWith('scd21-')).length,1);
 assert.equal(scdSources({...env,NEWS_SOURCE_DISABLED_KEYS:key}).rss.some(x=>x.key===key),false);
 assert.equal(SCD21_QUALIFIED.every(x=>!x.allowSnippet),true);
});
test('SCD21 adapts by real yield; no rapid polling of zero-yield feeds; provider-wide index cooldown and fair topic first pass',()=>{
 const now=new Date('2026-12-04T11:00:00Z'),H=3600000;
 const env={NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SCD21_ADAPTIVE_ENABLED:'1',NEWS_BALANCED_SOURCES_ENABLED:'1'};
 const sources=scdSources(env),coverage=SCD_TOPICS.map(topic=>({topic,total:20,deficit:5,archiveDeficit:5}));
 const hist=sources.rss.map(s=>({sourceKey:s.key,createdAt:new Date(now.getTime()-H),status:'ok',accepted:0,candidates:10,duplicates:9}));
 hist.push({sourceKey:'gdelt-astrology',createdAt:new Date(now.getTime()-2*H),status:'error',accepted:0,candidates:0,duplicates:0});
 const noYield=buildAdaptiveDiscoveryPlan(sources,coverage,hist,new Map(),new Map(),0,now,new Map(),new Map());
 assert.equal(noYield.filter(x=>!x.page).length,0);
 const productive=buildAdaptiveDiscoveryPlan(sources,coverage,hist,new Map(),new Map(),0,now,new Map([['universe-today',24]]),new Map());
 assert.equal(productive.some(x=>x.key==='universe-today'),true);
 assert.equal(productive.some(x=>x.isGdelt),false);
 assert.equal(sourceIntervalMs(0,0,5,5),4*H);
 assert.equal(sourceIntervalMs(0,0,0,0),12*H);
 assert.equal(sourceIntervalMs(14,0,5,5),30*60000);
 const allDue=buildAdaptiveDiscoveryPlan(sources,coverage,[],new Map(),new Map(),0,now,new Map(),new Map());
 const rss=allDue.filter(x=>x.source&&!x.page);
 assert.ok(rss.length<=12);assert.equal(new Set(rss.map(x=>x.topic)).size,8);
 assert.equal(new Set(rss.map(x=>new URL(x.url).hostname.replace(/^www\./,''))).size,rss.length);
 assert.deepEqual([0,2,3,5,8].map(evergreenDailyLimit),[5,5,4,2,1]);
});
test('SCD21 adaptive plan keeps archive discovery separate from translation balance and respects source cooldown',()=>{
 const now=new Date('2026-12-04T11:00:00Z'),H=3600000;
 const sources=scdSources({NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_BALANCED_SOURCES_ENABLED:'1'});
 const coverage=SCD_TOPICS.map(topic=>({topic,total:20,deficit:5,archiveDeficit:5}));
 const hist=sources.rss.map(s=>({sourceKey:s.key,createdAt:new Date(now.getTime()-H),status:'ok',accepted:0,candidates:10,duplicates:9}));
 const plan=buildAdaptiveDiscoveryPlan(sources,coverage,hist,new Map(),new Map(),now.getTime()+H,now,new Map(),new Map());
 assert.ok(plan.some(x=>x.page));assert.ok(plan.filter(x=>x.page).length<=2);
 const p=plan.find(x=>x.page);
 const blocked=buildAdaptiveDiscoveryPlan(sources,coverage,hist,new Map(),new Map([[p.source.key,now.getTime()+H]]),now.getTime()+H,now,new Map(),new Map());
 assert.equal(blocked.some(x=>x.source?.key===p.source.key),false);
});

import {isArchiveImport,portalDate} from '../apps/api/src/news-portal-policy.ts';
import {createConditionalFeedReader} from '../apps/api/src/news-safe-feed.mjs';
test('SCD21 a freshly published educational guide is not an archive import, even with a legacy evergreen tag',()=>{
 const now=new Date(),pub=new Date(now.getTime()-3600000),old=new Date(now.getTime()-48*3600000);
 const candidate={url:'https://example.org/guide',title:'Understanding the Navamsa chart in Vedic astrology',source:'Fixture',language:'en',publishedAt:pub,publishedAccuracy:'published',smartDiscovery:true,curatedSource:true,hint:'jyotish'};
 assert.ok(classify(candidate));assert.equal(classify(candidate).tags.includes('scd:evergreen-v2'),false);
 assert.equal(classify({...candidate,publishedAt:old}).tags.includes('scd:evergreen-v2'),true);
 const row={...candidate,id:'educational',topic:'jyotish',titleUk:'Значення карти Навамша',discoveredAt:now,tags:['scd:evergreen-v2']};
 assert.equal(isArchiveImport(row),false);assert.equal(portalDate(row),pub);
 assert.equal(measurePortalTopic([row],now).freshBoth,1);
 assert.equal(measurePortalTopic([row],now).evergreen,0);
 const archive={...row,publishedAt:old};
 assert.equal(isArchiveImport(archive),true);assert.equal(portalDate(archive),now);
 assert.equal(measurePortalTopic([archive],now).evergreen,1);
});
test('SCD21 conditional feed reads use validators only on exact URL, keep bounded cache and recheck robots on 304',async()=>{
 const xml='<rss><channel></channel></rss>',calls=[];
 let block=false;
 const get=async(url,opts)=>{
  calls.push({url,opts});
  if(url.endsWith('/robots.txt'))return {status:200,headers:{},body:block?'User-agent: *\nDisallow: /':'User-agent: *\nAllow: /'};
  return opts.validators?.etag?{status:304,headers:{},body:''}:{status:200,headers:{etag:'"v1"'},body:xml};
 };
 const read=createConditionalFeedReader(get,{maxEntries:1,maxBytes:1000});
 const a='https://example.org/feed',b='https://other.example.org/feed';
 assert.equal((await read(a)).unchanged,false);
 assert.equal((await read(a)).unchanged,true);
 assert.equal(calls.filter(c=>c.url.endsWith('/robots.txt')).length,2);
 await read(b);assert.equal((await read(a)).unchanged,false,'LRU eviction invalidates validator');
 block=true;await assert.rejects(read(a),/robots disallowed/);
});

import {selectPublicNewsRows} from '../apps/api/src/news-portal-policy.ts';
test('SCD21 ready bilingual duplicate survives newer untranslated headline, with shared coverage policy',()=>{
 const now=new Date('2026-12-04T10:00:00Z'), title='Museum exhibition explores historic tarot symbolism and printed card artwork';
 const base={id:'a',url:'https://example.org/a',source:'Independent publisher',topic:'tarot',title,language:'en',tags:['tarot'],publishedAt:new Date(now.getTime()-3600000),publishedAccuracy:'published',discoveredAt:now};
 const ready={...base,id:'b',url:'https://example.net/b',source:'Publisher B',publishedAt:new Date(now.getTime()-7200000),titleUk:'Музейна виставка історичних карт Таро'};
 assert.deepEqual(selectPublicNewsRows([base,ready],'uk').map(x=>x.id),['b']);
 assert.deepEqual(selectPublicNewsRows([base,ready],'en').map(x=>x.id),['b']);
 const coverage=measurePortalTopic([base,ready],now);
 assert.deepEqual([coverage.freshUk,coverage.freshEn,coverage.freshBoth,coverage.freshEither,coverage.afterGrouping],[1,1,1,1,1]);
});

import {parseNewsSitemap} from '../apps/api/src/news-sitemap-discovery.ts';
import {searchDemandBonus} from '../apps/api/src/news-adaptive-discovery.ts';
test('SCD21 sitemap adapter accepts only explicit original timestamp, same publisher and bounded news metadata',()=>{
 const now=Date.parse('2026-12-04T12:00:00Z'),s={name:'Fixture',url:'https://example.org/news.xml',hint:'yoga'};
 const url=(loc,date,lastmod='2026-12-04')=>'<url><loc>'+loc+'</loc><lastmod>'+lastmod+'</lastmod><news:news><news:publication><news:name>Fixture</news:name><news:language>en</news:language></news:publication><news:publication_date>'+date+'</news:publication_date><news:title>Yoga practice for a balanced daily routine</news:title></news:news></url>';
 const wrap=body=>'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">'+body+'</urlset>';
 const good=url('https://example.org/a','2026-12-04T10:00:00+02:00');
 const rows=parseNewsSitemap(wrap(good+good+url('https://other.example.org/b','2026-12-04T10:00:00Z')+url('https://example.org/c','2026-12-04')+url('https://example.org/d','2026-12-04T10:00:00')+url('https://example.org/e','2026-11-01T10:00:00Z')+url('https://example.org/f','2026-12-04T13:00:00Z')+url('https://example.org/g','2026-11-31T10:00:00Z')+'<url><loc>https://example.org/h</loc><lastmod>2026-12-04T11:00:00Z</lastmod></url>'),s,now);
 assert.equal(rows.length,1);assert.equal(rows[0].publishedAt.toISOString(),'2026-12-04T08:00:00.000Z');assert.equal(rows[0].publishedAccuracy,'published');
 assert.deepEqual(parseNewsSitemap('<!DOCTYPE urlset>'+wrap(good),s,now),[]);
 assert.deepEqual(parseNewsSitemap('<sitemapindex><sitemap><loc>https://example.org/news.xml</loc></sitemap></sitemapindex>',s,now),[]);
});
test('SCD21 sitemap network adapter uses same robots, redirects and conditional cache but distinct document format',async()=>{
 const xml='<urlset xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"></urlset>';
 const get=async(url,opts)=>url.endsWith('/robots.txt')?{status:404,headers:{},body:''}:opts.validators?.etag?{status:304,headers:{},body:''}:{status:200,headers:{etag:'"news-v1"'},body:xml};
 const read=createConditionalFeedReader(get),url='https://example.org/news.xml';
 assert.equal((await read(url,'news-sitemap')).unchanged,false);
 assert.equal((await read(url,'news-sitemap')).unchanged,true);
 await assert.rejects(read(url,'rss'),/invalid or unsafe/);
});
test('SCD21 GSC ranking is neutral when missing and is a bounded tie-breaker',()=>{
 assert.equal(searchDemandBonus(undefined),0);assert.equal(searchDemandBonus(NaN),0);assert.equal(searchDemandBonus(-1),0);assert.equal(searchDemandBonus(1e9),3);
});

import {classifyMetadataOnly} from '../apps/api/src/news-source-qualification.ts';
test('SCD21 metadata-only publisher requires attributable article host and title evidence after removing protected fields',()=>{
 const base={title:'Yoga asana practice for beginners',url:'https://example.org/a',source:'Fixture',language:'en',publishedAt:new Date(Date.now()-3600000),publishedAccuracy:'published',hint:'yoga',smartDiscovery:true,curatedSource:true,description:'A detailed description of yoga postures and daily movement.',imageUrl:'https://example.org/image.jpg'};
 const accepted=classifyMetadataOnly(base,'https://www.example.org/feed/');
 assert.ok(accepted.article);assert.equal(accepted.article.topic,'yoga');assert.equal(accepted.article.summary,'');assert.equal(accepted.article.imageUrl,null);
 assert.equal(classifyMetadataOnly({...base,url:'https://other.example.org/a'},'https://example.org/feed').reason,'metadata_cross_publisher');
 assert.equal(classifyMetadataOnly({...base,title:'How to build a better routine',description:'Yoga asana practice for beginners and yoga postures every day'},'https://example.org/feed').article,null);
});

test('SCD21 explicit operator list cannot accidentally activate a publisher on rights hold',()=>{
 const env={NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SCD21_ADAPTIVE_ENABLED:'1',NEWS_SCD21_APPROVED_SOURCE_KEYS:'scd21-askastrology-com,scd21-dailygalaxy-com,scd21-fitsri-com'};
 assert.equal(scdSources(env).rss.some(s=>['scd21-askastrology-com','scd21-dailygalaxy-com','scd21-fitsri-com'].includes(s.key)),false);
});

test('SCD22 metadata-only requalification excludes cross-publisher rows and keeps date provenance',()=>{
 const now=Date.now(),date=new Date(now-3600000).toUTCString();
 const item=(title,url)=>'<item><title>'+title+'</title><link>'+url+'</link><pubDate>'+date+'</pubDate></item>';
 const xml='<rss><channel>'+item('Yoga asana practice for beginners','https://example.org/a')+
  item('Yoga breathing exercises for beginners','https://elsewhere.org/b')+'</channel></rss>';
 const source={key:'scd21-example-org',topic:'yoga',publisher:'example.org',url:'https://example.org/feed',provenance:'fixture'};
 const generic=assessSourceFeed(source,xml,now),strict=assessSourceFeed(source,xml,now,'metadata-only');
 assert.equal(generic.qualificationMode,'original-probe');assert.equal(strict.qualificationMode,'metadata-only');
 assert.equal(strict.fresh24h,1);assert.equal(strict.reasons.metadata_cross_publisher,1);
 assert.equal(strict.potential7dByActualTopic.yoga,1);assert.equal(strict.potential30dByActualTopic.yoga,1);
 assert.ok(generic.fresh24h>=strict.fresh24h);
});

import {balancedArchiveDailyLimit as supplyDailyLimit} from '../apps/api/src/news-adaptive-discovery.ts';
import {balancePortalTopics as balanceReaderFeed} from '../apps/api/src/news-portal-policy.ts';
test('SCD22 balances the first page without duplicating articles or changing per-topic order',()=>{
 const items=[...SCD_TOPICS.flatMap(topic=>[{topic,id:topic+'-1'},{topic,id:topic+'-2'}]),{topic:'astronomy',id:'astronomy-3'}];
 const result=balanceReaderFeed(items);
 assert.equal(new Set(result.slice(0,8).map(x=>x.topic)).size,8);
 assert.equal(new Set(result.slice(8,16).map(x=>x.topic)).size,8);
 assert.deepEqual(result.filter(x=>x.topic==='astronomy').map(x=>x.id),['astronomy-1','astronomy-2','astronomy-3']);
 assert.equal(result.length,items.length);
});
test('SCD22 archive admission uses the budget-derived category target',()=>{
 assert.equal(supplyDailyLimit(55,2,5,3),53);
 assert.equal(supplyDailyLimit(55,60,60,0),0);
 assert.equal(supplyDailyLimit(1000,0,0,0),80);
});
test('SCD22 keeps dated educational archives and rejects missing feed dates explicitly',()=>{
 const now=Date.parse('2026-12-05T12:00:00Z');
 const base={url:'https://example.org/tarot',title:'Tarot card symbolism for beginners',publishedAt:new Date('2024-06-15T08:00:00Z'),source:'Fixture',language:'en',hint:'tarot',curatedSource:true,publishedAccuracy:'published',archiveOnly:true,smartDiscovery:true};
 assert.equal(scdEligibleDate(base,now),true);
 assert.equal(scdEligibleDate({...base,title:'Daily horoscope for December 1, 2026',archiveOnly:false,publishedAt:new Date('2026-12-01T10:00:00Z')},now),false);
 const diagnostics={};
 assert.equal(parseXml('<rss><channel><item><title>Tarot guide</title><link>https://example.org/tarot</link></item></channel></rss>','Fixture',diagnostics).length,0);
 assert.equal(diagnostics.feed_missing_date,1);
});

test('SCD23 retains Sanskrit transliteration and astronomy title evidence without relaxing date guards',()=>{
 const c={title:'Vedānta commentary on the Bhagavad Gītā',description:'',curatedSource:true,hint:'vedic',publishedAccuracy:'published',publishedAt:new Date('2026-10-01T00:00:00Z'),source:'fixture',url:'https://example.org/verse',language:'en'};
 assert.equal(smartNewsTopic(c)?.primary,'vedic');
 assert.equal(smartEvergreen(c,Date.parse('2026-12-06T00:00:00Z')),true);
 assert.equal(smartEvergreen({...c,title:'Vedānta workshop today'},Date.parse('2026-12-06T00:00:00Z')),false);
 assert.equal(smartNewsTopic({...c,title:'Stellar evolution and white dwarfs',hint:'astronomy'})?.primary,'astronomy');
 assert.equal(smartNewsTopic({...c,title:'Understanding Jyotiṣa and nakṣatra',hint:'jyotish'})?.primary,'jyotish');
});
test('SCD23 source remains inactive without a separate explicit approval',async()=>{
 const {SCD23_CANDIDATE_FEEDS,selectedNewsSources,isScd21Feed}=await import('../apps/api/src/news-sources.ts');
 const candidate=SCD23_CANDIDATE_FEEDS[0],env={NEWS_SMART_DISCOVERY_ENABLED:'1',NEWS_SCD21_ADAPTIVE_ENABLED:'1'};
 assert.equal(selectedNewsSources(env).rss.some(x=>x.key===candidate.key),false);
 assert.equal(candidate.allowSnippet,false);assert.equal(isScd21Feed(candidate.key),true);
 assert.equal(selectedNewsSources({...env,NEWS_SCD23_APPROVED_SOURCE_KEYS:candidate.key}).rss.some(x=>x.key===candidate.key),true);
});
test('SCD23 recorded headline translations count distinct articles and only the rolling window',async()=>{
 const {hasRecordedHeadlineNmt}=await import('../apps/api/src/news-public-coverage.ts');
 const now=new Date('2026-12-06T12:00:00Z');
 assert.equal(hasRecordedHeadlineNmt(['scd:headline-nmt-v1:2026-12-06T01:00:00Z'],now),true);
 for(const tags of [[],['scd:headline-nmt-v1:invalid'],['scd:headline-nmt-v1:2026-12-04T01:00:00Z'],['scd:headline-nmt-v1:2026-12-07T01:00:00Z']])assert.equal(hasRecordedHeadlineNmt(tags,now),false);
 const db={newsArticle:{findMany:async args=>args.take===10001?[{tags:['scd:headline-nmt-v1:2026-12-06T01:00:00Z','scd:headline-nmt-v1:2026-12-06T02:00:00Z']},{tags:[]}]:[]}};
 const r=await publicCoverageSnapshot(db,now,undefined,true);assert.equal(r.translated24h,1);assert.equal(r.available24h,0);
});
test('SCD23 permanent resources and video require genuine context',async()=>{
 const {topicReferenceTerms}=await import('../apps/web/lib/news-topic-context.ts');
 const {relatedNewsVideo}=await import('../apps/web/lib/news-video-context.ts');
 for(const topic of SCD_TOPICS)assert.ok(topicReferenceTerms(topic).length>=2);
 const item={topic:'astronomy',title:'Understanding a lunar eclipse',titleEn:'Understanding a lunar eclipse',titleUk:'Як відбувається місячне затемнення'};
 assert.match(relatedNewsVideo(item,'en').url,/youtube\.com\/watch\?v=/);
 assert.ok(relatedNewsVideo(item,'uk'));
 assert.equal(relatedNewsVideo({...item,topic:'tarot'},'en'),null);
 assert.equal(relatedNewsVideo({...item,title:'Solar eclipse',titleEn:'Solar eclipse',titleUk:'Сонячне затемнення'},'en'),null);
});

test('SCD24 replay audited December 8 topical false negatives and keep negative fixture rejected',t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-08T11:37:47Z')});
 const cases=[
  ['This Week Brings Dhanu Sankranti And Mokshada Ekadashi! How Will It Be For You?','jyotish','2026-12-08T09:04:01Z','jyotish'],
  ['Margashirsha Amavasya 2026: Know the Date, Muhurat, and Religious Significance!','jyotish','2026-12-07T18:30:00Z','jyotish'],
  ["Nancy Grace Roman's First Images: Surprises and Discoveries Everywhere",'astronomy','2026-12-07T22:19:27Z','astronomy'],
  ['Taming the Chaos in Low-Earth Orbit With Better Data','astronomy','2026-12-07T16:50:20Z','astronomy'],
  ['Reclaim Your No—and Say Yes to Yourself','meditation','2026-12-07T23:00:00Z','self-development'],
  ['How Awe Can Help Us Unlock Deeply Buried Emotions','self-development','2026-12-07T14:55:42Z','self-development'],
  ['The tarsier looks like a little visitor from outer space','astronomy','2026-12-07T18:00:00Z',null]
 ];
 for(const [title,hint,date,expected] of cases){
  const item={url:'https://example.org/story',title,description:'',publishedAt:new Date(date),source:'Fixture',language:'en',hint,curatedSource:true,smartDiscovery:true,publishedAccuracy:'published'};
  assert.equal(classify(item)?.topic??null,expected,title);
 }
});
test('SCD24 completed sky release remains visible next Kyiv day but daily forecast does not',()=>{
 const now=new Date('2026-12-08T11:37:47Z');
 const row={id:'release',url:'https://earthsky.org/space/roman/',title:'Nancy Grace Roman space telescope 1st images released today!',source:'EarthSky',language:'en',topic:'astronomy',publishedAt:new Date('2026-12-07T15:19:36Z'),discoveredAt:new Date('2026-12-07T16:00:00Z'),publishedAccuracy:'published',tags:['astronomy'],titleUk:'Перші знімки космічного телескопа Роман'};
 assert.equal(portalEligible(row,+now),true);
 assert.equal(portalEligible({...row,title:'Watch the lunar eclipse tonight'},+now),false);
 assert.equal(portalEligible({...row,title:'Daily horoscope for December 7, 2026',topic:'astrology'},+now),false);
 assert.equal(portalEligible(row,+now+8*86400000),false);
});
test('SCD24 recent publisher dates outrank later archive imports without rewriting timestamps',()=>{
 const now=new Date('2026-12-08T11:37:47Z');
 const fresh={id:'f',url:'https://example.org/f',source:'Fixture',publishedAt:new Date('2026-12-07T22:19:27Z'),publishedAccuracy:'published',tags:[],discoveredAt:new Date('2026-12-08T01:00:00Z')};
 const archive={...fresh,id:'a',publishedAt:new Date('2024-01-01T00:00:00Z'),discoveredAt:now,tags:['scd:evergreen-v2']};
 assert.equal([archive,fresh].sort((a,b)=>compareLatestPortalRows(a,b,+now))[0].id,'f');
 assert.equal(portalDate(archive).toISOString(),now.toISOString());
});
test('SCD24 seven-day deficit scheduler has a bounded RSS floor and respects backoff',()=>{
 const H=3600000,start=Date.parse('2026-12-08T00:00:00Z');
 const rss=Array.from({length:40},(_,i)=>({key:'test-'+i,name:'Source '+i,url:'https://source-'+i+'.example.org/feed',hint:SCD_TOPICS[i%8],allowSnippet:false,kind:'magazine'}));
 const sources={rss,gdelt:[],disabled:[]},coverage=SCD_TOPICS.map(topic=>({topic,total:100,deficit:5,archiveDeficit:0}));
 const history=[],last=new Map(),maxGap=new Map(),retry=new Map([['test-0',start+24*H]]);
 for(let ms=start;ms<start+7*24*H;ms+=15*60000){
  const plan=buildAdaptiveDiscoveryPlan(sources,coverage,history,new Map(),retry,0,new Date(ms),new Map(),new Map());
  assert.ok(plan.length<=12);
  assert.equal(new Set(plan.map(x=>new URL(x.url).host)).size,plan.length);
  for(const j of plan){
   if(j.key==='test-0')assert.ok(ms>=start+24*H);
   if(last.has(j.key))maxGap.set(j.key,Math.max(maxGap.get(j.key)||0,ms-last.get(j.key)));
   last.set(j.key,ms);history.push({sourceKey:j.key,createdAt:new Date(ms),status:'ok',accepted:0,candidates:10,duplicates:10});
  }
  while(history.length&&+history[0].createdAt<ms-24*H)history.shift();
 }
 assert.equal(last.size,40);assert.ok([...maxGap.values()].every(gap=>gap<=5*H));
});


test('NEWS4 production rejects catalog records but recognizes three observed astronomy false negatives',()=>{
 const base={source:'Fixture publisher',language:'en',publishedAt:new Date(Date.now()-60000),publishedAccuracy:'published',hint:'astronomy',curatedSource:true,smartDiscovery:true};
 const yes=[
  ['https://www.nasa.gov/blogs/missions/2026/12/12/nasa-northrop-grumman-work-toward-extra-kick-for-artemis/','NASA, Northrop Grumman Work Toward Extra Kick for Artemis'],
  ['https://earthsky.org/astronomy-essentials/rock-comet-3200-phaethon-geminid-meteor-shower/','Mysterious 3200 Phaethon is the source of the Geminids'],
  ['https://science.nasa.gov/image-article/apod-2026-december-12-phaethons-brood/','APOD: Phaethon’s Brood']
 ];
 for(const [url,title] of yes)assert.equal(classify({...base,url,title})?.topic,'astronomy',title);
 for(const [url,title] of [
  ['https://science.nasa.gov/exoplanets/star-catalog/gaia-14-a/','Gaia-14 A'],
  ['https://www.nasa.gov/people/george-gorospe/','George Gorospe'],
  ['https://www.nasa.gov/intelligent-systems-division/what-we-do/','What We Do'],
  ['https://evil.example/blogs/missions/artemis','NASA, Northrop Grumman Work Toward Extra Kick for Artemis'],
  ['https://science.nasa.gov/people/phaethon','Phaethon’s Brood']
 ])assert.equal(classify({...base,url,title}),null,title);
 assert.equal(classify({...base,url:yes[0][0],title:yes[0][1],curatedSource:false}),null);
});


test('NEWS4 explicit topic evidence distinguishes cultural festivals from astrology and general news',()=>{
 const base={url:'https://example.org/news/one',source:'Fixture',language:'en',publishedAt:new Date('2026-12-12T10:00:00Z'),publishedAccuracy:'published',smartDiscovery:true,curatedSource:true};
 const now=Date.parse('2026-12-12T12:00:00Z');
 for(const [title,topic] of [
  ['Vaikunta Ekadasi Festival Begins at Srirangam Temple','vedic'],
  ['Tirumala Temple Festival Begins with Sacred Recitation','vedic'],
  ['Hindu temple opens a new community library','vedic'],
  ['Panchang for December 12, 2026: Shukla Tritiya under Uttara Ashadha Nakshatra','jyotish'],
  ['Mercury trine Saturn supports choices for Virgo','astrology'],
  ['NASA reports general procurement changes',null],
  ['Premier league football results and score',null]
 ])assert.equal(classify({...base,title},now)?.topic??null,topic,title);
});
test('NEWS4 Atom alternate link, language, date precision, XML failure and replay clock',()=>{
 const xml='<feed xml:lang="en-US"><entry xml:lang="uk"><title>Практика медитації для початківців</title><link rel="self" href="https://example.org/feed/entry"/><link rel="enclosure" href="https://example.org/file.mp3"/><link rel="alternate" type="text/html" href="https://example.org/story"/><published>2026-12-11T10:00:00+02:00</published><updated>2026-12-12T18:00:00Z</updated></entry></feed>';
 const [a]=parseXml(xml,'Fixture');
 assert.equal(a.url,'https://example.org/story');assert.equal(a.language,'uk');assert.equal(a.publishedAt.toISOString(),'2026-12-11T08:00:00.000Z');assert.equal(a.publishedAccuracy,'published');
 assert.equal(parseXml(xml.replace(/<published>.*?<\/published>/,''),'Fixture')[0].publishedAccuracy,'observed');
 const reasons={};assert.equal(parseXml(xml.replace('2026-12-11T10:00:00+02:00','2026-12-11'),'Fixture',reasons).length,0);assert.equal(reasons.feed_invalid_date,1);
 assert.equal(parseXml('<html>server error</html>','Fixture',reasons).length,0);assert.equal(reasons.feed_invalid_envelope,1);
 const title='Daily horoscope for December 11, 2026';
 assert.equal(classify({...a,title,smartDiscovery:true,curatedSource:true},Date.parse('2026-12-11T12:00:00Z'))?.topic,'astrology');
 assert.equal(classify({...a,title,smartDiscovery:true,curatedSource:true},Date.parse('2026-12-13T12:00:00Z')),null);
});

test('NEWS4 Hindi title evidence does not route Tarot or daily Panchanga to an unrelated topic',()=>{
 const now=Date.parse('2026-12-12T12:00:00Z');
 const base={url:'https://example.org/hi/news',source:'Fixture',language:'hi',publishedAt:new Date('2026-12-12T08:00:00Z'),publishedAccuracy:'published',smartDiscovery:true,curatedSource:true};
 for(const [title,topic] of [
  ['आज का पंचांग 12 दिसंबर 2026: तिथि और शुभ मुहूर्त','jyotish'],
  ['साप्ताहिक टैरो राशिफल 14 से 20 दिसंबर 2026','tarot'],
  ['प्राणायाम और योगासन की सरल विधि','yoga'],
  ['ध्यान साधना और विपश्यना अभ्यास','meditation'],
  ['वेदांत और उपनिषद की परंपरा','vedic'],
  ['आत्म विकास और व्यक्तित्व विकास की आदतें','self-development'],
  ['खगोल विज्ञान में दूरबीन से नए अवलोकन','astronomy'],
  ['क्रिकेट मैच में ध्यान दें ये बातें',null]
 ])assert.equal(classify({...base,title},now)?.topic??null,topic,title);
 assert.equal(classify({...base,title:'आज का पंचांग 11 दिसंबर 2026: तिथि और शुभ मुहूर्त'},now),null);
 assert.equal(classify({...base,title:'साप्ताहिक टैरो राशिफल 14 से 20 दिसंबर 2026'},Date.parse('2026-12-21T12:00:00Z')),null);
});


test('NEWS4 next-day explicitly dated daily forecast retains its original date and expires after the target day',()=>{
 const publishedAt=new Date('2026-12-12T16:00:00Z');
 const base={url:'https://example.org/story',source:'Fixture',language:'en',publishedAt,publishedAccuracy:'published',smartDiscovery:true,curatedSource:true};
 for(const [title,topic] of [
  ['Daily horoscope for December 13, 2026','astrology'],
  ['Daily Tarot reading for December 13, 2026','tarot'],
  ['आज का पंचांग 13 दिसंबर 2026: तिथि और शुभ मुहूर्त','jyotish']
 ]){
  const row={...base,title};
  assert.equal(classify(row,Date.parse('2026-12-13T08:00:00Z'))?.topic,topic);
  assert.equal(classify(row,Date.parse('2026-12-13T08:00:00Z'))?.publishedAt.toISOString(),publishedAt.toISOString());
  assert.equal(classify(row,Date.parse('2026-12-14T08:00:00Z')),null);
  assert.equal(classify({...row,publishedAccuracy:'observed'},Date.parse('2026-12-13T08:00:00Z')),null);
 }
 assert.equal(classify({...base,title:'Daily horoscope for December 25, 2026'},Date.parse('2026-12-13T08:00:00Z')),null);
});
test('NEWS4 documented feed API origin can be qualified separately from publisher article origin; no implicit cross-host approval',()=>{
 const now=Date.parse('2026-12-13T08:00:00Z');
 const c={url:'https://www.example.org/story',source:'Fixture',language:'en',title:'Understanding the Navamsa chart in Jyotish',publishedAt:new Date(now-60000),publishedAccuracy:'published',smartDiscovery:true,curatedSource:true};
 const feed='https://api.example.org/rss';
 assert.equal(classifyMetadataOnly(c,feed,now).reason,'metadata_cross_publisher');
 assert.equal(classifyMetadataOnly(c,feed,now,['https://www.example.org']).article?.topic,'jyotish');
 assert.equal(classifyMetadataOnly({...c,url:'https://www.example.org.evil.com/story'},feed,now,['https://www.example.org']).reason,'metadata_cross_publisher');
});
test('NEWS4 specific temple ceremony and devotional program evidence is not general political or administrative news',()=>{
 const now=Date.parse('2026-12-13T08:00:00Z');
 const base={url:'https://news.tirumala.org/story',source:'TTD News',language:'en',publishedAt:new Date(now-60000),publishedAccuracy:'published',smartDiscovery:true,curatedSource:true,hint:'vedic'};
 for(const title of ['Devotional music, Vedic chanting and Harikatha at five venues in Tirupati','Adhyayanotsavams commence in Tirumala temple'])assert.equal(classify({...base,title},now)?.topic,'vedic',title);
 for(const title of ['TTD administrative committee approves budget','Minister arrives in Tirupati for meeting'])assert.equal(classify({...base,title},now),null,title);
});

test('NEWS4 ritual title evidence accepts specific temple traditions without blanket source admission',()=>{
 const now=Date.parse('2026-12-13T08:00:00Z');
 const base={url:'https://news.tirumala.org/story',source:'TTD News',language:'en',publishedAt:new Date(now-60000),publishedAccuracy:'published',smartDiscovery:true,curatedSource:true,hint:'vedic'};
 for(const title of ['Goddess Padmavathi blesses devotees on Surya Prabha Vahanam','Devotees pull the divine chariot during Rathotsavam','Special Abhishekam performed at Tirumala temple']){
  assert.equal(classifyMetadataOnly({...base,title},'https://news.tirumala.org/feed/',now).article?.topic,'vedic',title);
 }
 for(const title of ['Tirumala committee issues transport budget','Regional minister attends administrative meeting','Devotees receive a general traffic update']){
  assert.equal(classify({...base,title},now),null,title);
 }
});
test('NEWS4 RSS named RFC 822 timezone offsets retain exact publisher time, no timezone inference',()=>{
 const xml=date=>'<rss><channel><item><title>Mindfulness practice and attention</title><link>https://example.org/story</link><pubDate>'+date+'</pubDate></item></channel></rss>';
 for(const [date,iso] of [
  ['Sat, 12 Dec 2026 10:00:00 EST','2026-12-12T15:00:00.000Z'],
  ['Sat, 12 Dec 2026 10:00:00 PST','2026-12-12T18:00:00.000Z'],
  ['Sat, 12 Dec 2026 10:00:00 +0530','2026-12-12T04:30:00.000Z']
 ]){
  const [row]=parseXml(xml(date),'Fixture');
  assert.equal(row.publishedAt.toISOString(),iso);assert.equal(row.publishedAccuracy,'published');
 }
 for(const date of ['2026-12-12','Sat, 12 Dec 2026 10:00:00','Sat, 12 Dec 2026 10:00:00 IST']){
  const reasons={};assert.equal(parseXml(xml(date),'Fixture',reasons).length,0);assert.equal(reasons.feed_invalid_date,1);
 }
});

test('NEWS4 curated contextual practice topics, without generic source-only admission',async()=>{
 const {smartNewsTopic,smartEvergreen}=await import('../apps/api/src/news-domain.ts');
 const at=new Date('2024-06-15T08:00:00Z'),now=Date.parse('2026-12-13T09:00:00Z');
 const base={url:'https://example.org/story',source:'Fixture',language:'en',publishedAt:at,publishedAccuracy:'published',curatedSource:true};
 for(const [hint,title] of [['yoga','Downward-facing dog practice for beginners'],['meditation','Guided relaxation and body scan practice'],['self-development','Gymnastics mobility routine for beginners']]){
  const candidate={...base,hint,title};assert.equal(smartNewsTopic(candidate)?.primary,hint);assert.equal(smartEvergreen(candidate,now),true);
 }
 assert.equal(smartNewsTopic({...base,hint:'yoga',title:'Our new office opens this weekend'}),null);
 assert.equal(smartNewsTopic({...base,hint:'self-development',title:'Gymnastics championship results'}),null);
});


test('NEWS5 old educational material keeps original dates, dated events remain excluded',async()=>{
 const {classifyWithReason,smartEvergreen}=await import('../apps/api/src/news-domain.ts');
 const {classifyMetadataOnly}=await import('../apps/api/src/news-source-qualification.ts');
 const now=Date.parse('2026-12-13T12:00:00Z'),at=new Date('2009-03-01T12:00:00Z');
 const base={url:'https://example.org/guide',source:'Fixture',language:'en',publishedAt:at,publishedAccuracy:'published',curatedSource:true,smartDiscovery:true,archiveOnly:true};
 for(const [hint,title] of [['jyotish','Jupiter in the 11th house in Cancer'],['yoga','Yoga asana practice for beginners'],['meditation','Guided relaxation and body scan practice'],['tarot','Meaning of the Queen of Cups'],['vedic','Bhagavad Gita chapter commentary'],['self-development','Gymnastics mobility routine for beginners'],['astrology','Understanding the natal chart'],['astronomy','Understanding stellar evolution']]){
  const c={...base,hint,title};
  const r=classifyMetadataOnly(c,'https://example.org/feed',now);
  assert.equal(r.article?.topic,hint,title);assert.equal(r.article?.publishedAt.toISOString(),at.toISOString());assert.ok(r.article?.tags.includes('scd:evergreen-v2'));
 }
 for(const title of ['Daily horoscope for today','Yoga workshop registration','Yoga festival celebrated among devotees','Yoga practice for beginners in 2020','Yoga practice and guaranteed cure for cancer']){
  const c={...base,hint:'yoga',title};assert.equal(classifyWithReason(c,now).article,null,title);
 }
 const placement={...base,hint:'jyotish',title:'Jupiter in the 11th house in Cancer'};
 assert.equal(classifyWithReason({...placement,curatedSource:false},now).article,null);
 assert.equal(classifyWithReason({...placement,publishedAccuracy:'observed'},now).article,null);
 assert.equal(classifyWithReason({...placement,publishedAt:new Date(now+1)},now).article,null);
 assert.equal(classifyMetadataOnly({...placement,url:'https://elsewhere.org/guide'},'https://example.org/feed',now).article,null);
 assert.equal(smartEvergreen(placement,now,1826),false,'explicit caller age cap remains supported');
});

test('NEWS5 actual accepted yield improves due-source ordering without bypassing cooldown or host bounds',async()=>{
 const {acceptedYieldBonus,buildAdaptiveDiscoveryPlan}=await import('../apps/api/src/news-adaptive-discovery.ts');
 assert.equal(acceptedYieldBonus(0),0);assert.equal(acceptedYieldBonus(NaN),0);assert.ok(acceptedYieldBonus(8)>acceptedYieldBonus(1));assert.ok(acceptedYieldBonus(10000)<=12);
 const now=new Date('2026-12-13T12:00:00Z'),H=3600000;
 const rss=['a','b'].map(key=>({key,hint:'yoga',name:key,url:'https://'+key+'.example/feed',allowSnippet:false}));
 const sources={rss,gdelt:[]},coverage=[{topic:'yoga',total:20,deficit:5,archiveDeficit:5}];
 const hist=rss.map(s=>({sourceKey:s.key,createdAt:new Date(+now-5*H),status:'ok',accepted:0,candidates:100,duplicates:99}));
 const args=[sources,coverage,hist,new Map()];
 const out=buildAdaptiveDiscoveryPlan(...args,new Map(),0,now,new Map(),new Map([['b',9]]));
 assert.equal(out[0].key,'b');
 const blocked=buildAdaptiveDiscoveryPlan(...args,new Map([['b',+now+H]]),0,now,new Map(),new Map([['b',9]]));
 assert.ok(blocked.every(x=>x.source?.key!=='b'));
});


test('NEWS5 one-time age-policy replay honors latest archive evidence, host interval and cooldown',async()=>{
 const {archiveAgeReplayKeys,buildAdaptiveDiscoveryPlan}=await import('../apps/api/src/news-adaptive-discovery.ts');
 const now=new Date('2026-12-13T12:00:00Z'),H=3600000;
 const source={key:'yoga-basics',name:'Yoga Basics',hint:'yoga',url:'https://www.yogabasics.com/feed/',kind:'magazine',allowSnippet:false};
 const sources={rss:[source],gdelt:[]},coverage=SCD_TOPICS.map(topic=>({topic,total:20,deficit:5,archiveDeficit:topic==='yoga'?5:0}));
 const history=[{sourceKey:source.key,createdAt:new Date(+now-H),status:'ok',accepted:0,candidates:10,duplicates:0}];
 const key='scd-archive:'+source.key+':2',archive=new Map([[key,+now-3*H]]);
 const row={sourceKey:key,createdAt:new Date(archive.get(key)),status:'ok',rejectionReasons:{archive_age_limit:3}};
 assert.deepEqual([...archiveAgeReplayKeys([row],archive)],[key]);
 assert.equal(archiveAgeReplayKeys([row],new Map([[key,+now-2*H]])).size,0);
 assert.equal(archiveAgeReplayKeys([{...row,status:'error'}],archive).size,0);
 const opts={observedKeys:new Set([source.key]),coverageVerified:true,archivePolicyReplayKeys:archiveAgeReplayKeys([row],archive)};
 const call=(times,retry,options)=>buildAdaptiveDiscoveryPlan(sources,coverage,history,times,retry,0,now,new Map(),new Map(),new Map(),options);
 const next=call(archive,new Map(),opts);
 assert.equal(next.find(x=>x.page)?.key,key);
 assert.notEqual(call(archive,new Map([[key,+now+H]]),opts).find(x=>x.page)?.key,key);
 assert.ok(!call(new Map([[key,+now-H]]),new Map(),opts).some(x=>x.page));
 assert.notEqual(call(archive,new Map(),{...opts,archivePolicyReplayKeys:new Set()}).find(x=>x.page)?.key,key);
});
