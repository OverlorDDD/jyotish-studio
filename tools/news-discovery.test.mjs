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
 assert.equal(smartEvergreen({...evergreen,publishedAt:new Date('2018-05-01T12:00:00Z')},now.getTime()),false);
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

import {measurePublicCoverage} from '../apps/api/src/news-public-coverage.ts';
import {loadPublicNewsCandidates,compareLatest,finalizePublicNews} from '../apps/api/src/news-public-policy.ts';
import {summarizeScanEvidence} from '../apps/api/src/news-scan-evidence.ts';
test('SCD21 coverage measures actual localized latest cards, not database totals',()=>{
 const now=new Date('2026-12-04T10:00:00Z'),date=new Date('2026-12-04T08:00:00Z');
 const row=(id,title,extra={})=>({id,url:'https://example.org/'+id,source:'Independent Magazine',title,topic:'tarot',language:'en',tags:[],publishedAt:date,discoveredAt:date,publishedAccuracy:'published',titleUk:'Таро: '+id,...extra});
 const a=row('a','Museum exhibition explores historic tarot symbolism and printed card artwork');
 const b=row('b','Historic tarot symbolism and printed card artwork explored in museum exhibition',{publishedAt:new Date('2026-12-04T07:30:00Z')});
 const c=row('c','How to choose a tarot spread for beginners',{titleUk:null});
 const old=row('old','A guide to reading the Queen of Cups',{publishedAt:new Date('2025-11-01T12:00:00Z'),tags:['scd:evergreen-v2']});
 const observed=row('observed','Exploring the meaning of the tarot Hermit',{publishedAccuracy:'observed'});
 const own=row('own','Tarot practice of the day',{source:'Galaxiora Editorial'});
 const s=measurePublicCoverage([a,b,c,old,observed,own],now);
 assert.equal(s.freshVisibleUk24h,1);
 assert.equal(s.freshVisibleEn24h,2);
 assert.equal(s.freshVisibleBoth24h,1);
 assert.equal(s.visibleBoth.evergreen24h,1);
 assert.equal(s.visibleBoth.ownAdded24h,1);
 assert.equal(s.visibleBoth.observed24h,1);
 assert.equal(s.freshMissingUk,1);
 assert.equal(s.duplicateCardsSuppressed,1);
 assert.equal(s.freshDeficit,4);
 assert.equal(s.firstVisibleLag,null);
 assert.deepEqual(finalizePublicNews([b,a].sort(compareLatest),'uk').map(x=>x.id),['a']);
});
test('SCD21 candidate window is deterministic, union deduped and truncation explicit',async()=>{
 const a=Array.from({length:601},(_,i)=>({id:String(i)}));
 const calls=[];
 const db={newsArticle:{findMany:async q=>{calls.push(q);return calls.length===1?a:[a[0],{id:'archive'}]}}};
 const result=await loadPublicNewsCandidates(db,{status:'PUBLISHED',topic:'yoga'});
 assert.equal(result.candidateWindowLimited,true);assert.equal(result.rows.length,601);
 assert.deepEqual(calls[0].orderBy,[{publishedAt:'desc'},{id:'asc'}]);
 assert.equal(result.rows.some(x=>x.id==='600'),false);
});
test('SCD21 scan evidence distinguishes repeat scans, rejection reasons and bounded windows',()=>{
 const now=new Date('2026-12-04T12:00:00Z');
 const row=(days,extra={})=>({sourceKey:'feed',createdAt:new Date(now.getTime()-days*86400000),status:'ok',candidates:4,accepted:1,duplicates:2,rejected:1,errors:0,rejectionReasons:{off_topic:1},...extra});
 const result=summarizeScanEvidence([row(.5),row(3),row(12),row(31)],now,true);
 assert.deepEqual(result.map(x=>x.sources[0].scans),[1,2,3]);
 assert.equal(result[2].sources[0].reasons.off_topic,3);
 assert.ok(result.every(x=>x.limited));
});
