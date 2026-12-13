import test from 'node:test';
import assert from 'node:assert/strict';
import {parseXml} from '../apps/api/src/news-domain.ts';
import {evaluateEditorial,selectEditorialCandidates,news5rShadowEnabled} from '../apps/api/src/news/selection.ts';
import {shadowEvidence} from '../apps/api/src/news/shadow-store.ts';
import {fixture,evaluate} from './news5r-benchmark.mjs';
const now=Date.parse('2026-12-13T15:00:00Z');
const item={url:'https://example.org/article',title:'The role of ethics in ordinary life',source:'Fixture',language:'en',hint:'vedic',sourceKey:'hinduism-today',publishedAt:new Date('2010-01-01T00:00:00Z'),publishedAccuracy:'published',identityConfirmed:true,rightsAllowed:true,curatedSource:true};
test('RSS and Atom categories bounded, old parser security unchanged',()=>{
 const rss='<rss><channel><item><title>Example educational article</title><link>https://example.org/article</link><pubDate>Sun, 13 Dec 2026 12:00:00 GMT</pubDate><category>Philosophy</category><category>Philosophy</category><category>Practice</category></item></channel></rss>';
 assert.deepEqual(parseXml(rss,'Fixture')[0].categories,['Philosophy','Practice']);
 const atom='<feed><entry><title>Example educational article</title><link href="https://example.org/article"/><published>2026-12-13T12:00:00Z</published><category term="Philosophy"/></entry></feed>';
 assert.deepEqual(parseXml(atom,'Fixture')[0].categories,['Philosophy']);
 assert.equal(parseXml('<!DOCTYPE rss>'+rss,'Fixture').length,0);
});
test('independent evidence, no age-only veto, no weak-source admission, rights and date veto',()=>{
 const out=evaluateEditorial(item,now);assert.equal(out.decision,'accept');assert.equal(out.contentKind,'evergreen');
 assert.equal(evaluateEditorial({...item,sourceKey:'unknown'},now).decision,'review');
 const blocked=evaluateEditorial({...item,rightsAllowed:false},now);assert.equal(blocked.decision,'reject');assert.equal(blocked.evidence.topic,'dedicated_source');
 assert.equal(evaluateEditorial({...item,identityConfirmed:false},now).decision,'reject');
 assert.equal(evaluateEditorial({...item,publishedAt:new Date(now+1)},now).decision,'reject');
 assert.equal(evaluateEditorial({...item,categories:['Shopping']},now).decision,'reject');
 assert.equal(evaluateEditorial({...item,title:'Daily horoscope for December 1, 2026'},now).decision,'reject');
 assert.equal(news5rShadowEnabled({}),false);assert.equal(news5rShadowEnabled({NEWS5R_SELECTION_MODE:'active'}),false);
});
test('repeated poll does not duplicate verdict, changed metadata does, rights-safe storage',()=>{
 const ctx={sourceKey:'hinduism-today',hint:'vedic',feedUrl:'https://example.org/feed',allowSnippet:false,isGdelt:false};
 const a=shadowEvidence({...item,description:'Not permitted for persistent storage'},ctx,new Date(now));
 const b=shadowEvidence(item,ctx,new Date(now+1000));
 assert.equal(a.verdict.id,b.verdict.id);assert.equal(a.row.editorialDescription,null);
 assert.notEqual(a.verdict.id,shadowEvidence({...item,categories:['Philosophy']},ctx,new Date(now)).verdict.id);
 assert.equal(shadowEvidence(item,{...ctx,feedUrl:'https://elsewhere.org/feed'},new Date(now)).verdict.decision,'reject');
});
test('selection is bounded, topic-balanced and globally deduplicated',()=>{
 const assessment=evaluateEditorial(item,now);
 const make=(id,publisher,topic)=>({urlHash:id,sourceKey:'fixture',publisher,publishedAt:item.publishedAt,assessment:{...assessment,topic}});
 const rows=[make('a','P','vedic'),make('a','P','vedic'),make('b','P','vedic'),make('c','P','vedic'),make('d','Q','yoga')];
 const selected=selectEditorialCandidates(rows,10);
 assert.equal(selected.length,3);assert.equal(new Set(selected.map(r=>r.urlHash)).size,3);assert.equal(selected[1].assessment.topic,'yoga');
 assert.deepEqual(selectEditorialCandidates(rows,0),[]);
});
test('historical diagnostic replay runs candidate on all 206, does not certify activation',()=>{
 const samples=fixture.samples.map(s=>({...s,candidate_decision:evaluateEditorial({url:'https://example-'+s.publisher_key+'.com/'+s.id,title:s.title,publishedAt:new Date(s.published_date+'T12:00:00Z'),publishedAccuracy:'published',source:s.publisher_key,language:'en',hint:s.topic_hint,sourceKey:s.publisher_key,curatedSource:true,identityConfirmed:true,rightsAllowed:true},now).decision}));
 const result=evaluate(samples,'candidate_decision');
 console.log('NEWS5R_DIAGNOSTIC_ONLY',JSON.stringify({all:result.all,holdout:result.bySplit.holdout,bySourceTopic:result.bySourceTopic}));
 assert.equal(result.all.TP+result.all.FP+result.all.FN+result.all.TN,184);
});

test('explicit annual forecast expires at named year end; ambiguous transit stays review',()=>{
 const annual={...item,sourceKey:'tarot-lady',hint:'tarot',title:'The Tarot Card of the Year for 2027',publishedAt:new Date('2026-11-07T12:00:00Z')};
 const r=evaluateEditorial(annual,now);assert.equal(r.contentKind,'event');assert.equal(r.validUntil,'2027-12-31');assert.equal(r.decision,'accept');
 const transit={...item,sourceKey:'astrosage',hint:'jyotish',title:'Jupiter Retrograde In Leo 2026: Impact On 12 Zodiac Signs',publishedAt:new Date('2026-12-09T12:00:00Z')};
 assert.equal(evaluateEditorial(transit,now).decision,'review');
 assert.equal(evaluateEditorial(annual,Date.parse('2028-01-01T12:00:00Z')).decision,'reject');
});
test('owner gate and stored publication verdict fail closed; no default activation',async()=>{
 const {storedVerdictVisible,publicationData}=await import('../apps/api/src/news/publication.ts');
 const {NEWS5R_RULESET,acceptedSourceKeys}=await import('../apps/api/src/news/selection.ts');
 assert.equal(acceptedSourceKeys({NEWS5R_SELECTION_MODE:'active'}).size,0);
 const p={editorialRuleset:NEWS5R_RULESET,editorialSourceKey:'hinduism-today',editorialKind:'evergreen',editorialValidUntilDay:null,publishedAt:item.publishedAt,publishedAccuracy:'published'};
 assert.equal(storedVerdictVisible(p,now,{}),false);
 assert.equal(storedVerdictVisible({publishedAt:item.publishedAt},now,{}),true);
 const env={NEWS5R_SELECTION_MODE:'active',NEWS5R_ACCEPTED_RULESET:NEWS5R_RULESET,NEWS5R_APPROVED_TEXT_KEYS:'hinduism-today',NEWS_SCD30_ENABLED:'1'};
 assert.equal(storedVerdictVisible(p,now,env),true);
 assert.equal(storedVerdictVisible({...p,editorialKind:'event',editorialValidUntilDay:'2026-12-12'},now,env),false);
 const data=publicationData({...item,urlHash:'x',publisher:item.source},evaluateEditorial(item,now),new Date(now));
 assert.equal(data.publishedAt,item.publishedAt);assert.equal(data.editorialKind,'evergreen');assert.equal(data.summaryKind,'no_context');assert.equal(data.imageUrl,undefined);
});

test('video policy requires independent approval, bounded evidence and explicit expiry',async()=>{
 const {evaluateVideo,videoEditorialActive,referenceVerdictVisible,VIDEO_RULESET}=await import('../apps/api/src/news/video-editorial.ts');
 const c={...item,title:'A quiet moment to reflect',hint:'meditation',curatedSource:true};
 assert.equal(evaluateVideo(c,new Date(now),false,true).decision,'accept');
 assert.equal(evaluateVideo({...c,title:'Daily horoscope for December 1, 2026'},new Date(now),true,true).decision,'reject');
 assert.equal(evaluateVideo({...c,title:'A forecast for this week'},new Date(now),true,true).decision,'review');
 assert.equal(videoEditorialActive('scd30-video:plum-village',{}),false);
 const env={NEWS_YOUTUBE_PUBLIC_APPROVED:'1',NEWS5R_SELECTION_MODE:'active',NEWS5R_ACCEPTED_VIDEO_RULESET:VIDEO_RULESET,NEWS5R_APPROVED_VIDEO_KEYS:'scd30-video:plum-village'};
 const row={sourceKey:'scd30-video:plum-village',editorialRuleset:VIDEO_RULESET,editorialKind:'event',editorialValidUntilDay:'2026-12-12'};
 assert.equal(referenceVerdictVisible(row,new Date(now),env),false);
});
test('generic sitemap does not invent publication dates or accept foreign hosts',async()=>{
 const {evergreenSitemapCandidates}=await import('../apps/api/src/news/sitemap-discovery.ts');
 const xml='<urlset><url><loc>https://example.org/card</loc><lastmod>2026-12-12</lastmod></url><url><loc>https://elsewhere.org/card</loc></url></urlset>';
 assert.deepEqual(evergreenSitemapCandidates(xml,'https://example.org/card-sitemap.xml'),[{url:'https://example.org/card',lastModifiedHint:'2026-12-12',publishedAt:null}]);
 assert.deepEqual(evergreenSitemapCandidates('<!DOCTYPE x>'+xml,'https://example.org/card-sitemap.xml'),[]);
});

test('bounded video refresh distinguishes checked from unobserved IDs',async()=>{
 const {referenceDeletionFilter}=await import('../apps/api/src/news-reference.ts');
 assert.deepEqual(referenceDeletionFilter('channel',['video:a'],['a','b']),{sourceKey:'channel',id:{in:['video:a','video:b'],notIn:['video:a']}});
 assert.deepEqual(referenceDeletionFilter('channel',[],[]),{sourceKey:'channel',id:{in:[],notIn:[]}});
 assert.deepEqual(referenceDeletionFilter('channel',[]),{sourceKey:'channel'});
});
test('diagnostic fixture cannot be relabelled to improve metrics',()=>{
 const altered=fixture.samples.map(s=>({...s,candidate_decision:'review'}));altered[0].title='changed';assert.throws(()=>evaluate(altered,'candidate_decision'),/Original fixture mutated/);
});

test('source-aware relevance: yoga essays without yoga keywords and publisher categories across lanes',()=>{
 const yoga={...item,sourceKey:'integral-yoga',hint:'yoga',title:'What Makes Us Whole',publishedAt:new Date('2018-05-01T12:00:00Z')};
 assert.equal(evaluateEditorial(yoga,now).decision,'accept');
 assert.equal(evaluateEditorial(yoga,now).topic,'yoga');
 const meditation=evaluateEditorial({...yoga,categories:['Meditation','Featured Philosophy']},now);
 assert.equal(meditation.topic,'meditation');assert.equal(meditation.decision,'accept');assert.equal(meditation.evidence.topic,'publisher_category');
 assert.equal(evaluateEditorial({...yoga,title:'Understanding tarot card symbolism',categories:['Yoga']},now).topic,'tarot');
 assert.equal(evaluateEditorial({...yoga,title:'Join our upcoming teacher training',categories:['Yoga']},now).decision,'reject');
 assert.equal(evaluateEditorial({...yoga,title:'A conference opened last winter'},now).decision,'reject');
 assert.equal(evaluateEditorial({...yoga,title:'Football scores and sports betting'},now).decision,'reject');
 assert.equal(evaluateEditorial({...yoga,sourceKey:'unknown',categories:['Meditation']},now).topic,'meditation');
 assert.equal(evaluateEditorial({...yoga,sourceKey:'unknown',categories:[]},now).decision,'review');
});
test('podcast/press release format is not a commercial veto; stale events remain blocked',()=>{
 const article={...item,sourceKey:'astrotwins',hint:'astrology',publishedAt:new Date(now-3600000),title:'Understanding the birth chart',categories:['Podcasts','Astrology']};
 assert.equal(evaluateEditorial(article,now).decision,'accept');
 const daily={...article,title:'Daily Horoscopes: Today In Your Stars'};
 const verdict=evaluateEditorial(daily,now);assert.equal(verdict.decision,'accept');assert.equal(verdict.validUntil,'2026-12-13');
 assert.notEqual(evaluateEditorial(daily,now+86400000).decision,'accept');
 assert.equal(evaluateEditorial({...daily,title:'Daily horoscope for December 1, 2026'},now).decision,'reject');
});

test('specialist source trust does not turn navigation, offers or old named-day forecasts into articles',()=>{
 const c={...item,sourceKey:'astrotwins',hint:'astrology',publishedAt:new Date(now-3600000)};
 assert.equal(evaluateEditorial({...c,title:'Weekly Individual Sign'},now).decision,'reject');
 assert.equal(evaluateEditorial({...c,title:'Daily Individual Sign'},now).decision,'reject');
 assert.notEqual(evaluateEditorial({...c,title:'Daily Horoscope for Friday December 11'},now).decision,'accept');
 const y={...c,sourceKey:'integral-yoga',hint:'yoga'};
 assert.equal(evaluateEditorial({...y,title:'Give the Gift of Inspiration This Holiday Season!'},now).decision,'reject');
 assert.equal(evaluateEditorial({...y,title:'Unlimited Yoga Passes Are Back!'},now).decision,'reject');
 assert.equal(evaluateEditorial({...y,title:'The meaning of a balanced life'},now).decision,'accept');
 const jy={...c,sourceKey:'astrosage',hint:'jyotish',title:'Astrology and the natal chart',categories:['Vedic Astrology']};
 assert.equal(evaluateEditorial(jy,now).topic,'jyotish');
 const alternative={...y,sourceKey:'yoga-calm',title:'The role of community in the classroom',categories:['Mindfulness']};
 assert.equal(evaluateEditorial(alternative,now).topic,'meditation');
 assert.equal(evaluateEditorial(alternative,now).decision,'accept');
});

test('sitemap page evidence uses original publication metadata only',async()=>{
 const {archivePageEvidence}=await import('../apps/api/src/news/sitemap-discovery.ts');
 const url='https://example.org/card';
 const head='<html><head><title>Learning the meaning of a card</title><meta property="article:modified_time" content="2026-12-12T00:00:00Z"><meta property="article:tag" content="Tarot"></head><body>Must not be stored</body></html>';
 const a=archivePageEvidence(head,url,'2026-12-12');
 assert.equal(a.publishedAt,null);assert.equal(a.publicationEvidence,'missing');assert.deepEqual(a.categories,['Tarot']);assert.ok(!JSON.stringify(a).includes('Must not be stored'));
 const published=head.replace('</head>','<meta property="article:published_time" content="2012-01-01T10:00:00Z"></head>');
 assert.equal(archivePageEvidence(published,url,null).publishedAt,'2012-01-01T10:00:00.000Z');
 assert.equal(archivePageEvidence(published.replace('2012-01-01','2012-02-30'),url,null).publishedAt,null);
 assert.equal(archivePageEvidence(head.replace('</head>','<link rel="canonical" href="https://elsewhere.org/card"></head>'),url,null),null);
});
test('archive metadata probe respects robots, same-host redirect, and HTML shape',async()=>{
 const {probeFeed}=await import('../apps/api/src/news-safe-feed.mjs');
 let calls=0;const get=async(url)=>{calls++;return url.endsWith('/robots.txt')?{status:200,headers:{},body:'User-agent: *\nDisallow: /private'}:{status:200,headers:{'content-type':'text/html'},body:'<!DOCTYPE html><html><head><title>Learning tarot</title></head></html>'};};
 await assert.rejects(probeFeed('https://example.org/private',get,async()=>{},'article-meta'),/robots/);assert.equal(calls,1);
 assert.match((await probeFeed('https://example.org/public',get,async()=>{},'article-meta')).xml,/Learning tarot/);
 const redirect=async(url)=>url.endsWith('/robots.txt')?{status:200,headers:{},body:''}:{status:302,headers:{location:'https://elsewhere.org/card'},body:''};
 await assert.rejects(probeFeed('https://example.org/public',redirect,async()=>{},'article-meta'),/cross-site/);
});

test('recurring tarot spread is reusable only with an explicit method taxonomy and no dated prediction',()=>{
 const c={...item,sourceKey:'biddy-tarot',hint:'tarot',title:'Full Moon in Libra Tarot Spread',publishedAt:new Date('2025-04-10T12:00:00Z'),categories:['Tarot Spreads']};
 const v=evaluateEditorial(c,now);assert.equal(v.decision,'accept');assert.equal(v.contentKind,'evergreen');assert.equal(v.validUntil,null);
 assert.notEqual(evaluateEditorial({...c,categories:[]},now).decision,'accept');
 assert.notEqual(evaluateEditorial({...c,title:'Full Moon in Libra Tarot Spread April 10 2025'},now).contentKind,'evergreen');
 assert.notEqual(evaluateEditorial({...c,title:'Full Moon in Libra 2025 predictions for every zodiac sign'},now).decision,'accept');
 assert.equal(evaluateEditorial({...c,rightsAllowed:false},now).decision,'reject');
});

test('named monthly forecast keeps actual month end and branded newsletter tags do not establish topic',()=>{
 const c={...item,sourceKey:'astrotwins',hint:'astrology',title:'December 2026 Horoscope: Finish Lines and Do-Over Chances',publishedAt:new Date('2026-12-05T12:00:00Z')};
 const v=evaluateEditorial(c,now);assert.equal(v.decision,'accept');assert.equal(v.validUntil,'2026-12-31');assert.equal(evaluateEditorial(c,Date.parse('2027-01-01T12:00:00Z')).decision,'reject');
 const hit={...item,sourceKey:'tarot-lady',hint:'tarot',title:'The Hit List – Super random things',categories:['The Hit List','tarot lady favorites','tarot lady hit list']};
 assert.notEqual(evaluateEditorial(hit,now).decision,'accept');
 assert.equal(evaluateEditorial({...hit,title:'A guide to tarot card symbolism',categories:['Tarot']},now).decision,'accept');
 assert.equal(evaluateEditorial({...item,sourceKey:'lions-roar',hint:'meditation',title:'We’d love to speak to you!'},now).decision,'reject');
 assert.equal(evaluateEditorial({...item,sourceKey:'biddy-tarot',hint:'tarot',title:'Introducing the Tarot Advisor Certification: The Next Evolution of Biddy Tarot’s Certification Program'},now).decision,'reject');
});
test('official card library extracts only approved same-host card paths and no invented dates',async()=>{
 const {cardLibraryIndexCandidates,BIDDY_LIBRARY_INDEX}=await import('../apps/api/src/news/sitemap-discovery.ts');
 const html='<a href="/tarot-card-meanings/major-arcana/the-fool/">Fool</a><a href="/tarot-card-meanings/minor-arcana/suit-of-cups/six-of-cups/">Six</a><a href="/tarot-card-meanings/major-arcana/">Index</a><a href="https://evil.example.org/tarot-card-meanings/major-arcana/foo">Other</a><a href="/tarot-card-meanings/major-arcana/the-fool/">Duplicate</a>';
 const rows=cardLibraryIndexCandidates(html,BIDDY_LIBRARY_INDEX);
 assert.equal(rows.length,2);assert.ok(rows.every(r=>r.publishedAt===null&&r.lastModifiedHint===null));
 assert.deepEqual(cardLibraryIndexCandidates(html,'https://other.example.org/'),[]);
});

test('fresh publisher content wins over old events and evergreen candidates before publisher caps',()=>{
 const assessment=evaluateEditorial(item,now);
 const rows=[{urlHash:'old-event',sourceKey:'fixture',publisher:'P',publishedAt:new Date(now-2*86400000),assessment:{...assessment,contentKind:'event',score:99}},{urlHash:'fresh-education',sourceKey:'fixture',publisher:'P',publishedAt:new Date(now-3600000),assessment:{...assessment,contentKind:'evergreen',score:4}}];
 assert.equal(selectEditorialCandidates(rows,1,1,now)[0].urlHash,'fresh-education');
});

test('translation queue honors versioned expiry, activation and reusable archive verdicts',async()=>{
 const {translationVerdictEligible}=await import('../apps/api/src/news-editorial.ts');
 const {NEWS5R_RULESET}=await import('../apps/api/src/news/selection.ts');
 const env={NEWS5R_SELECTION_MODE:'active',NEWS5R_ACCEPTED_RULESET:NEWS5R_RULESET,NEWS5R_APPROVED_TEXT_KEYS:'hinduism-today',NEWS_SCD30_ENABLED:'1'};
 const row={editorialRuleset:NEWS5R_RULESET,editorialSourceKey:'hinduism-today',editorialKind:'evergreen',editorialValidUntilDay:null,publishedAt:item.publishedAt,publishedAccuracy:'published'};
 assert.equal(translationVerdictEligible(row,now,env),true);
 assert.equal(translationVerdictEligible(row,now,{}),false);
 assert.equal(translationVerdictEligible({...row,editorialKind:'event',editorialValidUntilDay:'2026-12-12'},now,env),false);
 assert.equal(translationVerdictEligible({...row,editorialKind:'event',editorialValidUntilDay:'2026-12-31'},now,env),true);
 assert.equal(translationVerdictEligible({},now,{}),true);
});

test('versioned video must have a real original publication date and valid expiry even after approval',async()=>{
 const {referenceVerdictVisible,VIDEO_RULESET}=await import('../apps/api/src/news/video-editorial.ts');
 const env={NEWS_YOUTUBE_PUBLIC_APPROVED:'1',NEWS5R_SELECTION_MODE:'active',NEWS5R_ACCEPTED_VIDEO_RULESET:VIDEO_RULESET,NEWS5R_APPROVED_VIDEO_KEYS:'scd30-video:plum-village'};
 const row={sourceKey:'scd30-video:plum-village',editorialRuleset:VIDEO_RULESET,editorialKind:'evergreen',editorialValidUntilDay:null,publishedAt:new Date(now-86400000)};
 assert.equal(referenceVerdictVisible(row,new Date(now),env),true);
 for(const publishedAt of [null,new Date(NaN),new Date(now+1)])assert.equal(referenceVerdictVisible({...row,publishedAt},new Date(now),env),false);
 assert.equal(referenceVerdictVisible({...row,editorialKind:'event',editorialValidUntilDay:'not-a-date'},new Date(now),env),false);
});
test('forum review export can inspect all eligible links but runtime keeps one, no copied question title',async()=>{
 const {FORUM_RULES,forumSource,forumReviewCandidates,parseForumLinks}=await import('../apps/api/src/news/forum-links.ts');
 const s=forumSource(FORUM_RULES[0]),at=Math.floor(now/1000)-3600;
 const raw={items:[1,2,3].map(question_id=>({question_id,is_answered:true,tags:['meditation-concentration'],creation_date:at,title:'How can I improve concentration in meditation?',link:'https://buddhism.stackexchange.com/questions/'+question_id+'/question'}))};
 const rows=forumReviewCandidates(raw,s,new Date(now));
 assert.equal(rows.length,3);assert.equal(parseForumLinks(raw,s,new Date(now)).length,1);
 assert.ok(rows.every(r=>r.title===FORUM_RULES[0].label&&!r.url.includes('/question/')));
 assert.throws(()=>forumReviewCandidates({...raw,backoff:20},s,new Date(now)),/retry after/);
});
