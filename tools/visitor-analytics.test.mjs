import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {eligiblePublicHtmlSection} from '../apps/web/lib/visitor-analytics-policy.ts';
import {countVisitorAggregate,toolMetric,validSection} from '../apps/api/src/visitor-aggregate.ts';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const normal={
 accept:'text/html,application/xhtml+xml',agent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/156.0.0.0 Safari/537.36',
 purpose:null,routerPrefetch:null,rsc:null,fetchDest:'document'
};
test('Human-looking document requests classify only allowlisted coarse public sections',()=>{
 for(const [url,section] of [
  ['/','home'],['/en/astrology/jyotish','jyotish'],
  ['/uk/news','news'],['/en/learn/vedic-moon','learn'],
  ['/en/panchanga','panchanga'],['/en/tarot/cards/moon','tarot_cards']
 ])assert.equal(eligiblePublicHtmlSection(url,normal),section,url);
 for(const path of ['/en/','/uk','/en','/uk/learn','/en/learn','/en/admin','/uk/account','/uk/personal','/api/v1/health',
  '/en/news/secret-article','/en/community/topic/private','/uk/astrology/jyotish?birth=private'])
  assert.equal(eligiblePublicHtmlSection(path,normal),null,path);
});
test('Bots, prefetch, RSC, non-HTML requests and redirects never enter estimated HTML counters',()=>{
 for(const agent of ['Googlebot/2.1','bingbot','Twitterbot','HeadlessChrome/156','curl/8.2.0',
  'python-requests/2.31','Google-InspectionTool','Lighthouse','SemrushBot','Playwright'])
  assert.equal(eligiblePublicHtmlSection('/en/panchanga',{...normal,agent}),null,agent);
 for(const patch of [{accept:'application/json'},{purpose:'prefetch'},{routerPrefetch:'1'},
  {rsc:'1'},{fetchDest:'image'},{agent:null}])
  assert.equal(eligiblePublicHtmlSection('/en/panchanga',{...normal,...patch}),null,JSON.stringify(patch));
});
test('Atomic bucket upsert receives ONLY day + section + metric + increment, no identifiers',async()=>{
 const mutations=[];
 const prisma={visitorAggregate:{upsert:async x=>{mutations.push(x);return x;}}};
 await countVisitorAggregate(prisma,'public_html_request','home');
 await countVisitorAggregate(prisma,'jyotish_chart_completed','jyotish');
 assert.equal(mutations.length,2);
 assert.deepEqual(Object.keys(mutations[0]).sort(),['create','update','where']);
 assert.deepEqual(Object.keys(mutations[0].create).sort(),['count','day','metric','section']);
 assert.equal(mutations[0].create.count,1);
 assert.deepEqual(mutations[0].update,{count:{increment:1}});
 assert.equal(mutations[0].create.day.toISOString().slice(11),'00:00:00.000Z');
 assert.equal(JSON.stringify(mutations).match(/ip|cookie|fingerprint|client_id|url|referrer/gi),null);
 assert.equal(validSection('private'),false);
 await assert.rejects(countVisitorAggregate(prisma,'public_html_request','private'));
});
test('Tool metrics are emitted only for completed 2xx HTTP requests, not for failures',()=>{
 assert.equal(toolMetric('POST','/api/v1/charts/calculate'),'jyotish_chart_completed');
 assert.equal(toolMetric('POST','/api/v1/tarot/readings'),'tarot_spread_completed');
 assert.equal(toolMetric('GET','/api/v1/panchanga/day'),'panchanga_calculation_completed');
 for(const [method,path] of [['GET','/api/v1/charts/calculate'],['POST','/api/v1/charts/secret'],
  ['GET','/api/v1/admin/overview'],['POST','/api/v1/panchanga/day']])
  assert.equal(toolMetric(method,path),null);
 const api=source('apps/api/src/main.ts');
 assert.match(api,/res\.statusCode>=200&&res\.statusCode<300/);
 assert.match(api,/res\.on\('finish'/);
});
test('Telemetry endpoint is loopback and secret protected, admin aggregate is gated',()=>{
 const api=source('apps/api/src/visitor-analytics.ts');
 const admin=source('apps/api/src/admin.ts');
 const middleware=source('apps/web/middleware.ts');
 assert.match(api,/loopbackAddress\(req\.socket\.remoteAddress\)/);
 assert.match(api,/timingSafeEqual/);
 assert.match(middleware,/event\.waitUntil\(fetch/);
 assert.match(middleware,/eligiblePublicHtmlSection/);
 assert.doesNotMatch(middleware,/JSON\.stringify\(\{(?:ip|cookie|session)/);
 assert.match(admin,/@Get\('traffic\/visitor-analytics'\)[\s\S]{0,150}await this\.requireAdmin\(req\)/);
});
test('GA4 and business-tool names only, never natal or private payload',()=>{
 const code=source('apps/web/app/components/GrowthConsent.tsx');
 const chart=source('apps/web/app/astrology/jyotish/page.tsx');
 const panchanga=source('apps/web/app/components/PanchangaHub.tsx');
 const tarot=source('apps/web/app/components/TarotStudio.tsx');
 assert.match(code,/__galaxioraLastPageView===routeKey/);
 assert.match(code,/pathname==='\/'\?'\/en':pathname/);
 assert.match(code,/send_page_view:false/);
 assert.match(code,/galaxiora_debug_ping/);
 assert.ok(code.includes('window.gtag=function gtag('));
 assert.ok(code.includes('dataLayer?.push(arguments)'));
 assert.ok(!code.includes('dataLayer?.push(args)'));
 assert.match(code,/tagStatus\('request_observed'\)/);
 assert.doesNotMatch(code,/role="dialog"|position:'fixed'/);
 const preferences=source('apps/web/app/components/AnalyticsPreferences.tsx');
 assert.match(preferences,/data-testid="analytics-consent-state"/);
 assert.match(chart,/reportGrowthEvent\('jyotish_chart_completed'\)/);
 assert.match(panchanga,/reportGrowthEvent\('panchanga_calculation_completed'\)/);
 assert.match(tarot,/reportGrowthEvent\('tarot_spread_completed'\)/);
 assert.doesNotMatch(code,/window\.gtag\?\.\('event',detail\.name,detail\)/);
});

test('production release guard: Next.js-generated next-env.d.ts is safely recognized, other edits blocked',()=>{
 const script=source('tools/ga4-visitor-aws-release.sh');
 assert.match(script,/git diff --cached --quiet/);
 assert.match(script,/changed" == "apps\/web\/next-env\.d\.ts"/);
 assert.match(script,/git restore --source=HEAD --worktree -- apps\/web\/next-env\.d\.ts/);
 assert.match(script,/next-env\.d\.ts\.generated-before-deploy/);
 const section=script.match(/if \[\[ "\$DIRTY_NEXT_ENV" == 1 \]\]; then\n node - <<'NODE'\n([\s\S]*?)\nNODE\nfi/);
 assert.ok(section,'Native guard source must be executable from AWS deploy');
 const dir=mkdtempSync(join(tmpdir(),'galaxiora-aws-next-env-'));
 const target=join(dir,'apps/web/next-env.d.ts');
 mkdirSync(join(dir,'apps/web'),{recursive:true});
 const prefix='/// <reference types="next" />\n/// <reference types="next/image-types/global" />\n';
 const check=content=>{
  writeFileSync(target,content);
  return spawnSync(process.execPath,['-'],{cwd:dir,input:section[1],encoding:'utf8'});
 };
 try{
  assert.equal(check(prefix+'// This file is maintained by Next.js.\n').status,0,'tracked baseline');
  assert.equal(check(prefix+'import "./.next/types/routes.d.ts";\n\n// NOTE: This file should not be edited\n// see https://nextjs.org/docs/app/api-reference/config/typescript for more information.\n').status,0,'Next.js build output');
  assert.notEqual(check(prefix+'import "some-external-package";\n').status,0,'unexpected arbitrary import');
  assert.notEqual(check(prefix+'const unexpected = true;\n').status,0,'unexpected code change');
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('new public server-only categories are counted and accepted without private routes',()=>{for(const [p,s] of [['/uk/aura','aura'],['/en/partners','partners'],['/uk/pedia','learn'],['/en/pedia/glossary','learn'],['/uk/panchanga/kyiv','panchanga'],['/en/nakshatra/ashwini','nakshatra'],['/uk/astrology/divisional-charts','astrology']]){assert.equal(eligiblePublicHtmlSection(p,normal),s);assert.equal(validSection(s),true);}for(const p of ['/uk/personal','/en/horoscope/personal','/uk/admin','/en/aura?private=x'])assert.equal(eligiblePublicHtmlSection(p,normal),null);});

import {validBrowserEvent,growthSummary} from '../apps/api/src/growth-observatory.ts';
import {allowed,returnMetric} from '../apps/web/lib/first-party-analytics.ts';
test('browser aggregate payload is fixed and private data is rejected',()=>{assert.deepEqual(validBrowserEvent({section:'aura',metric:'tool_success'}),{section:'aura',metric:'tool_success'});for(const e of [{section:'aura',metric:'tool_success',birth:'private'},{section:'personal',metric:'browser_view'},{section:'news',metric:'tool_success'},{section:'aura',metric:'browser_day_next'}])assert.equal(validBrowserEvent(e),null);assert.equal(allowed('anonymous',null,false),true);assert.equal(allowed('anonymous','rejected',false),false);assert.equal(allowed('consent',null,false),false);assert.equal(allowed('consent','accepted',true),false);assert.equal(returnMetric('2026-12-01','2026-12-02'),'browser_day_next');assert.equal(returnMetric('2026-12-02','2026-12-02'),null);});
test('growth summary excludes today, marks missing first day, and checks minimum samples',()=>{const day=new Date('2026-12-02T00:00:00Z');const r=(d,section,metric,count)=>({day:new Date(d+'T00:00:00Z'),section,metric,count});const x=growthSummary([r('2026-11-30','aura','browser_view',60),r('2026-12-02','aura','browser_view',5),r('2026-11-30','aura','tool_start',20),r('2026-11-30','aura','tool_failure',8),r('2026-11-30','home','browser_day_next',3)],7,day,new Date('2026-11-01T00:00:00Z'));assert.equal(x.totals.views,60);assert.equal(x.live.views,5);assert.equal(x.returnRate,null);assert.ok(x.insights.some(i=>i.code==='tool_errors'));assert.equal(x.viewChange,null);const y=growthSummary([],7,day,null);assert.ok(y.daily.every(d=>d.values===null));assert.equal(y.comparable,false);});

test('Missing collection days cannot create a false period drop',()=>{const today=new Date('2026-12-02T00:00:00Z');const a=growthSummary([{day:new Date('2026-11-20T00:00:00Z'),section:'home',metric:'browser_view',count:100},{day:new Date('2026-11-30T00:00:00Z'),section:'home',metric:'browser_view',count:10}],7,today,new Date('2026-11-01T00:00:00Z'));assert.equal(a.comparable,false);assert.equal(a.viewChange,null);assert.equal(a.daily.filter(d=>d.values!==null).length,1);assert.ok(!a.insights.some(i=>i.code==='views_down'));});

test('First launch day: live Aura actions and section totals are visible but history stays unknown',()=>{const day=new Date('2026-12-02T00:00:00Z');const row=(section,metric,count)=>({day,section,metric,count});const x=growthSummary([row('aura','browser_view',12),row('jyotish','browser_view',16),row('aura','tool_start',3),row('aura','tool_success',2),row('aura','tool_export_intent',1)],7,day,day);assert.equal(x.live.views,28);assert.equal(x.live.successes,2);assert.equal(x.liveBySection.aura,12);assert.equal(x.liveTools.aura.successes,2);assert.equal(x.liveTools.aura.exports,1);assert.equal(x.observedDays,0);assert.equal(x.liveObserved,true);assert.equal(x.totals.views,0);assert.equal(x.viewChange,null);assert.ok(x.daily.every(d=>d.values===null));assert.deepEqual(x.tools,{});const ui=source('apps/web/app/components/AdminAnalyticsPanel.tsx');assert.match(ui,/own\?\.liveObserved/);assert.match(ui,/has\?c\?\.views:null/);assert.match(ui,/:'—'/);});

import {browserFlowMetric} from '../apps/web/lib/first-party-analytics.ts';
test('Anonymous flow counters distinguish entrances, actual internal navigation and reload',()=>{
 const classify=(prev,path,first,type,ref)=>browserFlowMetric(prev,path,first,type,ref,'https://galaxiora.com');
 assert.equal(classify(null,'/en/aura',true,'navigate','https://example.com/private?q=secret'),'browser_entry');
 assert.equal(classify(null,'/en/aura',true,'navigate',''),'browser_entry');
 assert.equal(classify(null,'/en/aura',true,'reload',''),'browser_other_view');
 assert.equal(classify('/en/aura','/en/panchanga',false,'navigate',''),'browser_navigation');
 assert.equal(classify(null,'/en/panchanga',true,'navigate','https://galaxiora.com/en/aura'),'browser_navigation');
 assert.equal(classify(null,'/en/aura',true,'back_forward',''),'browser_other_view');
 assert.equal(classify(null,'/en/aura',false,'navigate',''),'browser_other_view');
 const day=new Date('2026-12-03T00:00:00Z');const row=(metric,count)=>({day,section:'aura',metric,count});
 const x=growthSummary([row('browser_view',8),row('browser_entry',2),row('browser_navigation',3),row('browser_other_view',1)],7,day,day);
 assert.equal(x.live.views,8);assert.equal(x.live.entries,2);assert.equal(x.live.navigations,3);assert.equal(x.live.flowViews,6);assert.equal(x.totals.flowViews,0);
 for(const metric of ['browser_entry','browser_navigation','browser_other_view'])assert.ok(validBrowserEvent({section:'aura',metric}));
});

import {newsNavigationMetric} from '../apps/web/lib/first-party-analytics.ts';
test('News-to-tool events are observed public route transitions, not link clicks',()=>{const a='Mozilla/5.0 Chrome/156 Safari/537.36',origin='https://galaxiora.com';assert.equal(newsNavigationMetric('/en/news', '',origin,false,'navigate','aura',a),'browser_news_tool');assert.equal(newsNavigationMetric(null,origin+'/uk/news',origin,true,'navigate','jyotish',a),'browser_news_tool');assert.equal(newsNavigationMetric(null,'https://example.com/news',origin,true,'navigate','jyotish',a),null);assert.equal(newsNavigationMetric('/en/news','',origin,false,'navigate','news',a),null);assert.equal(newsNavigationMetric('/en/news','',origin,false,'navigate','about',a),'browser_news_navigation');assert.equal(validBrowserEvent({section:'aura',metric:'browser_news_tool'}),null);assert.ok(validBrowserEvent({section:'news',metric:'browser_news_tool'}));});

import {browserDayLag} from '../apps/web/lib/first-party-analytics.ts';
import {browserAudience,hourlyAudience} from '../apps/api/src/growth-observatory.ts';
test('Opt-in lag aggregates deduplicate within a completed period without IDs',()=>{
 const today=new Date('2026-12-09T12:00:00Z'),day=new Date('2026-12-09T00:00:00Z');
 const rows=[],add=(date,lag,n=1)=>{const day=new Date(date+'T00:00:00Z');rows.push({day,section:'home',metric:'browser_day_lag_'+String(lag).padStart(2,'0'),count:n},{day,section:'home',metric:lag===0?'browser_day_first':lag===1?'browser_day_next':'browser_day_return',count:n});};
 add('2026-12-01',0);add('2026-12-02',1);add('2026-12-03',1);add('2026-12-04',1);add('2026-12-05',1);add('2026-12-06',1);add('2026-12-07',1);add('2026-12-08',1);add('2026-12-05',0);add('2026-12-08',3);add('2026-12-09',1);
 const result=browserAudience(rows,day,7);assert.equal(result.unique,2);assert.equal(result.today,1);assert.equal(result.observedDays,7);
 assert.equal(browserAudience(rows.slice(2),day,7).unique,null);
 assert.equal(browserAudience(rows,day,30).unique,null);
 assert.equal(browserDayLag('2026-12-01','2026-12-04'),'browser_day_lag_03');assert.equal(browserDayLag('2026-12-04','2026-12-04'),null);assert.equal(browserDayLag('2026-10-01','2026-12-04'),'browser_day_lag_31');
 assert.ok(validBrowserEvent({section:'home',metric:'browser_day_lag_31'}));assert.equal(validBrowserEvent({section:'aura',metric:'browser_day_lag_01'}),null);assert.equal(validBrowserEvent({section:'home',metric:'browser_day_lag_32'}),null);
 const hourly=hourlyAudience([{day,section:'home',metric:'hour_09_browser_view',count:8},{day,section:'home',metric:'hour_09_browser_entry',count:3},{day,section:'home',metric:'hour_13_browser_view',count:9}],today);assert.equal(hourly.hours[9].views,8);assert.equal(hourly.hours[9].entries,3);assert.equal(hourly.hours[9].navigations,null);assert.equal(hourly.hours[13].views,null);
});
test('Hourly and lag aggregate pairs share a single transaction and UTC day',async()=>{
 const writes=[],transactions=[];const prisma={visitorAggregate:{upsert:x=>{writes.push(x);return x;}},$transaction:async x=>{transactions.push(x);}};
 const now=new Date('2026-12-04T23:59:59Z');
 await countVisitorAggregate(prisma,'browser_view','aura',now);await countVisitorAggregate(prisma,'browser_day_lag_04','home',now);
 assert.equal(transactions.length,2);assert.deepEqual(writes.map(x=>x.create.metric),['browser_view','hour_23_browser_view','browser_day_return','browser_day_lag_04']);assert.ok(writes.every(x=>x.create.day.toISOString()==='2026-12-04T00:00:00.000Z'));
});

test('Our own articles: only published codes are counted, an outage keeps the list, reports tell stories apart',async()=>{
 const {parseOwnStories,ownStories}=await import('../apps/api/src/own-stories.ts'),{publicStoryPath}=await import('../apps/web/lib/growth-metrics.ts');
 const row=(id,status='live',extra={})=>({id,status,uk:{title:'Карта 2027 року'},en:{title:'The card of 2027'},...extra});
 const good={items:[row('af0ab29f'),row('33900f45','preview'),row('bad'),row('a8ad1612','live',{en:null}),null]};
 assert.deepEqual([...parseOwnStories(good)],[['af0ab29f',{uk:'Карта 2027 року',en:'The card of 2027'}]]);assert.equal(parseOwnStories('x').size,0);
 let calls=0;const load=async()=>{calls++;return {ok:true,text:async()=>JSON.stringify(good)};},t0=1e12;
 const [a,b]=await Promise.all([ownStories(load,t0),ownStories(load,t0)]);assert.equal(calls,1);assert.ok(a.has('af0ab29f')&&b.has('af0ab29f'));
 assert.ok((await ownStories(async()=>{throw Error('offline');},t0+7e5)).has('af0ab29f'));
 assert.ok((await ownStories(async()=>({ok:true,text:async()=>'{}'}),t0+14e5)).has('af0ab29f'));
 const story='/uk/news/karta-2027-roku-spravedlyvist-iak-porakhuvaty-svoiu-af0ab29f';assert.equal(publicStoryPath(story),story);
 for(const p of ['/uk/news','/uk/news/tarot','/uk/news/af0ab29f','/uk/news/A-af0ab29f',story+'?d=1995-01-02','/uk/passport/leo-af0ab29f','/uk/news/'+'a'.repeat(200)+'-af0ab29f'])assert.equal(publicStoryPath(p),null,p);
});
