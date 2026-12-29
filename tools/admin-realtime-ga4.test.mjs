import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ga4RealtimeConfigStatus,parseRealtimeActiveUsers,parseGa4Sessions} from '../apps/api/src/admin-ga4-realtime.ts';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('GA4 Data API totals are parsed as genuine nonnegative integer active users',()=>{
 assert.equal(parseRealtimeActiveUsers({rows:[{metricValues:[{value:'7'}]}]}),7);
 assert.equal(parseRealtimeActiveUsers({rows:[]}),0);
 assert.equal(parseRealtimeActiveUsers({}),0);
 for(const x of [
  {rows:[{metricValues:[{value:'nan'}]}]},
  {rows:[{metricValues:[{value:'-2'}]}]},
  {rows:[{metricValues:[{value:'3.5'}]}]},
  {rows:[{metricValues:[{value:'1'}]},{metricValues:[{value:'2'}]}]},
  null
 ])assert.throws(()=>parseRealtimeActiveUsers(x));
});
test('GA4 Data API remains explicitly unavailable without server-only configuration',()=>{
 const oldId=process.env.GA4_PROPERTY_ID,oldKey=process.env.GA4_SERVICE_ACCOUNT_KEY_FILE;
 try{
  delete process.env.GA4_PROPERTY_ID;delete process.env.GA4_SERVICE_ACCOUNT_KEY_FILE;
  assert.equal(ga4RealtimeConfigStatus(),'not_configured');
  process.env.GA4_PROPERTY_ID='G-SZDVCT8TF4';
  process.env.GA4_SERVICE_ACCOUNT_KEY_FILE='/tmp/no-key.json';
  assert.equal(ga4RealtimeConfigStatus(),'invalid');
 }finally{
  if(oldId===undefined)delete process.env.GA4_PROPERTY_ID;else process.env.GA4_PROPERTY_ID=oldId;
  if(oldKey===undefined)delete process.env.GA4_SERVICE_ACCOUNT_KEY_FILE;else process.env.GA4_SERVICE_ACCOUNT_KEY_FILE=oldKey;
 }
});
test('Admin real-time endpoint cannot expose Google credentials or bypass ADMIN auth',()=>{
 const api=read('apps/api/src/admin.ts');
 const service=read('apps/api/src/admin-ga4-realtime.ts');
 const ui=read('apps/web/app/components/AdminDashboard.tsx');
 const panel=read('apps/web/app/components/AdminAnalyticsPanel.tsx');
 assert.match(api,/@Get\('traffic\/realtime'\)[\s\S]{0,220}await this\.requireAdmin\(req\)/);
 assert.match(api,/private,no-store/);
 assert.match(service,/auth\/analytics\.readonly/);
 assert.match(service,/analyticsdata\.googleapis\.com\/v1beta\/properties\//);
 assert.doesNotMatch(service,/user_id|email.*metric|birthDate|birthTime|TarotQuestion/);
 assert.match(ui,/AdminAnalyticsPanel/);
 assert.match(panel,/\/api\/v1\/admin\/traffic\//);
 assert.match(panel,/'realtime'/);
 assert.match(panel,/status==='not_configured'/);
 assert.match(panel,/status==='unavailable'/);
 assert.match(panel,/activeUsers30m/);
});

test('GA4 sessions are separate from realtime users and every source explains itself',()=>{
 assert.equal(parseGa4Sessions({rows:[{metricValues:[{value:'19'}]}]}),19);
 assert.equal(parseGa4Sessions({rows:[]}),0);
 const panel=read('apps/web/app/components/AdminAnalyticsPanel.tsx');
 assert.match(panel,/What it is/);assert.match(panel,/Where from/);assert.match(panel,/What is missing/);
 assert.match(panel,/public_html_request/);
 assert.equal((panel.match(/testId:'ga4-active30'/g)||[]).length,1);
});

import {parseSearchRows,parseGaMetrics} from '../apps/api/src/admin-growth-performance.ts';
test('growth reports preserve missing days and validate counts',()=>{const x=parseSearchRows([{keys:['2026-11-30'],clicks:2,impressions:62,ctr:.0323,position:43.6}], '2026-11-24','2026-11-30');assert.equal(x.length,1);assert.equal(x[0].ctr,2/62);assert.throws(()=>parseSearchRows([{keys:['2026-11-30'],clicks:3,impressions:2,position:1}],'2026-11-24','2026-11-30'));assert.deepEqual(parseGaMetrics({metricValues:[{value:'27'},{value:'1'},{value:'42'}]}),{sessions:27,users:1,views:42});assert.throws(()=>parseGaMetrics(undefined));assert.match(read('apps/api/src/admin.ts'),/@Get\('traffic\/growth-performance'\)[\s\S]{0,250}await this\.requireAdmin\(req\)/);});

test('growth performance endpoint is admin-only and separates data sources',()=>{const c=read('apps/api/src/admin-growth-performance.ts');assert.match(c,/dataState:'final'/);assert.match(c,/webmasters\.readonly/);assert.match(c,/batchRunReports/);assert.match(c,/endDate:'yesterday'/);assert.match(c,/Promise\.all\(\[search\(days\),analytics\(days\)\]\)/);const news=read('apps/api/src/news.ts');assert.match(news,/newsSourceScan\.groupBy\(\{by:\['status'\],where:\{createdAt:\{gte:activitySince\}\}/);});

test('Key metrics keep fresh Google data explicitly separate from finalized periods',()=>{const api=read('apps/api/src/admin-growth-performance.ts');assert.match(api,/startDate:today,endDate:today,dimensions:\['date'\],type:'web',dataState:'all'/);assert.match(api,/startDate:'today',endDate:'today'/);const ui=read('apps/web/app/components/AdminAnalyticsPanel.tsx');assert.match(ui,/data-testid="analytics-key-metrics"/);assert.match(ui,/not equal to people/);assert.match(ui,/flowViews/);});

import {newsPageSample,NEWS_PAGE_FILTER} from '../apps/api/src/admin-growth-performance.ts';
import {readScdMetrics,NEWS_TOPICS} from '../apps/web/lib/news-admin-metrics.ts';
test('news SEO sample is filtered and optional SCD fields stay unavailable',()=>{assert.equal(NEWS_TOPICS.length,8);assert.equal(readScdMetrics(undefined),null);const x=readScdMetrics({version:1,window:'rolling24h',generatedAt:'2026-12-04T10:00:00Z',fresh24h:0,categories:{jyotish:{freshUk:2,freshEn:1,freshBoth:3}}});assert.equal(x.fresh24h,0);assert.equal(x.freshToday,null);assert.equal(x.categories.jyotish.freshBoth,null);assert.match(NEWS_PAGE_FILTER.filters[0].expression,/news/);const s=newsPageSample([{keys:['https://galaxiora.com/uk/news/jyotish'],clicks:2,impressions:20,position:9},{keys:['https://galaxiora.com/en/aura'],clicks:1,impressions:5,position:2}]);assert.equal(s.sampled,1);assert.equal(s.byCategory[0].key,'jyotish');assert.equal(s.byLanguage[0].key,'uk');});

import {newsPrioritySignals} from '../apps/web/lib/news-admin-metrics.ts';
test('news recommendations use measured gaps only, not unavailable fields or small search samples',()=>{
 assert.deepEqual(newsPrioritySignals(null,null).map(x=>x.code),['scd_unavailable']);
 const scd=readScdMetrics({version:1,window:'rolling24h',generatedAt:'2026-12-04T10:00:00Z',categories:{jyotish:{freshBoth:0},tarot:{freshBoth:4},yoga:{freshBoth:6}}});
 const signals=newsPrioritySignals(scd,{totals:{impressions:10,clicks:0,ctr:0,position:8},previous:{impressions:20,clicks:0}});
 assert.deepEqual(signals.map(x=>[x.code,x.topic]),[['fresh_gap','jyotish'],['fresh_gap','tarot']]);
 assert.ok(newsPrioritySignals(scd,{totals:{impressions:120,clicks:0,ctr:0,position:8},previous:{impressions:300,clicks:2}}).some(x=>x.code==='search_decline'));
});

test('SCD23 GSC newly observed queries distinguish empty and unavailable prior samples',async()=>{
 const {newsQueryEvidence}=await import('../apps/api/src/admin-growth-performance.ts');
 const rows=[{keys:['moon phase'],impressions:8,clicks:0},{keys:['lunar eclipse'],impressions:2,clicks:1},{keys:['invalid'],impressions:1,clicks:2}];
 assert.equal(newsQueryEvidence(rows,[]).querySample.newlyObserved,2);
 assert.equal(newsQueryEvidence(rows,null).querySample.newlyObserved,null);
 assert.equal(newsQueryEvidence(rows,[rows[0]]).newQueries[0].query,'lunar eclipse');
});

import {searchCountries,gaCountries} from '../apps/api/src/admin-growth-performance.ts';
import {alpha2} from '../apps/api/src/country-codes.ts';
test('Country rows keep only what Google reported; unknown regions stay unknown',()=>{
 assert.equal(alpha2('ukr'),'UA');assert.equal(alpha2('POL'),'PL');assert.equal(alpha2('zzz'),null);assert.equal(alpha2(undefined),null);
 assert.deepEqual(searchCountries([{keys:['ukr'],clicks:1,impressions:90},{keys:['usa'],clicks:3,impressions:20},{keys:['zzz'],clicks:0,impressions:4},{keys:['deu'],clicks:0,impressions:0},{keys:['fra'],clicks:-1,impressions:4}]),
  [{country:'US',value:20,clicks:3},{country:'UA',value:90,clicks:1},{country:null,value:4,clicks:0}]);
 const row=(id,n)=>({dimensionValues:[{value:id}],metricValues:[{value:n}]});
 assert.deepEqual(gaCountries([row('UA','2'),row('US','5'),row('(not set)','1'),row('PL','bad')]),[{country:'US',value:5},{country:'UA',value:2},{country:null,value:1}]);
 assert.deepEqual(gaCountries(undefined),[]);
 assert.match(read('apps/api/src/admin-growth-performance.ts'),/dimensions:\[\{name:'countryId'\}\]/);
});
