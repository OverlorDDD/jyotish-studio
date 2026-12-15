/** Same real RSS input, frozen capture time, no human labels and no writes.
 * Distinguishes potential qualification from actual admission / visibility. */
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {RSS_SOURCES,isBalancedFeed,isScd21RightsHeld,isScd21Feed} from '../apps/api/src/news-sources.ts';
import {canonicalUrl,publisherDomain,classifyWithReason,TOPICS} from '../apps/api/src/news-domain.ts';
import {classifyMetadataOnly} from '../apps/api/src/news-source-qualification.ts';
import {shadowEvidence} from '../apps/api/src/news/shadow-store.ts';
import {NEWS5R_RULESET} from '../apps/api/src/news/selection.ts';
import {freshnessBreakdown} from './news5r-freshness.mjs';
const file=process.argv[2],out=process.argv[3];assert.ok(file&&out,'Input and output paths required');
const data=JSON.parse(readFileSync(file,'utf8')),now=new Date(data.meta.capturedAt);
assert.ok(Number.isFinite(+now)&&+now<=Date.now());assert.ok(Array.isArray(data.samples));
const registry=new Map(RSS_SOURCES.map(s=>[s.key,s])),seen=new Set(),rows=[];
for(const x of data.samples){
 const s=registry.get(x.publisher_key);if(!s||isScd21RightsHeld(s.key))continue;
 const url=canonicalUrl(x.url);if(!url||seen.has(url)||publisherDomain(url)!==publisherDomain(s.url))continue;seen.add(url);
 const publishedAt=new Date(x.publishedAt);if(!Number.isFinite(+publishedAt))continue;
 const item={url,title:x.title,publishedAt,publishedAccuracy:x.publishedAccuracy,source:s.name,language:x.language??'unknown',categories:x.categories??[],description:x.description??undefined};
 const archiveOnly=x.feed_page>1,metadataOnly=isScd21Feed(s.key),allowSnippet=s.allowSnippet&&!archiveOnly;
 const ctx={sourceKey:archiveOnly?'scd-archive:'+s.key+':'+x.feed_page:s.key,feedUrl:s.url,hint:s.hint,allowSnippet,archiveOnly,metadataOnly,isGdelt:false};
 const v=shadowEvidence(item,ctx,now);if(!v)continue;
 const legacy={...item,hint:s.hint,archiveOnly,allowSnippet,allowEvergreenArchive:isBalancedFeed(s.key),smartDiscovery:true,curatedSource:true};
 const old=metadataOnly?classifyMetadataOnly(legacy,s.url,+now):classifyWithReason(legacy,+now);
 rows.push({id:x.id,url,publishedAt:publishedAt.toISOString(),publishedAccuracy:x.publishedAccuracy,sourceKey:s.key,sourceTopic:s.hint,split:x.split,old:old.article?'accept':'reject',oldReason:old.reason,new:v.verdict.decision,topic:v.verdict.topic,kind:v.verdict.contentKind,evidence:v.verdict.evidence,categories:item.categories.length>0});
}
const aggregate=rs=>({unique:rs.length,legacyEligible:rs.filter(x=>x.old==='accept').length,newEligible:rs.filter(x=>x.new==='accept').length,review:rs.filter(x=>x.new==='review').length,reject:rs.filter(x=>x.new==='reject').length,newOnly:rs.filter(x=>x.new==='accept'&&x.old!=='accept').length,legacyOnly:rs.filter(x=>x.old==='accept'&&x.new!=='accept').length,rerouted:rs.filter(x=>x.new==='accept'&&x.topic!==x.sourceTopic).length,withCategories:rs.filter(x=>x.categories).length});
const by=key=>Object.fromEntries([...new Set(rows.map(r=>r[key]))].map(v=>[v,aggregate(rows.filter(r=>r[key]===v))]));
const report={ruleset:NEWS5R_RULESET,capturedAt:now.toISOString(),scope:'offline real metadata; legacy uses available rights-permitted descriptions only; not exact production environment, not accuracy, not publication counts',all:aggregate(rows),bySourceTopic:by('sourceTopic'),byPublisher:by('sourceKey'),bySplit:by('split'),freshness:freshnessBreakdown(rows,TOPICS,now),rows};
writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log('NEWS5R_REAL_REPLAY '+JSON.stringify({ruleset:report.ruleset,all:report.all,bySourceTopic:report.bySourceTopic,freshness:report.freshness}));
