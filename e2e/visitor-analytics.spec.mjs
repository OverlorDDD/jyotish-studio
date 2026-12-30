import {test,expect} from '@playwright/test';
import {openMenu} from './open-menu.mjs';
import {PrismaClient} from '@prisma/client';
const Chrome='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36';
async function total(metric='public_html_request'){
 const prisma=new PrismaClient();
 try{const rows=await prisma.visitorAggregate.findMany({where:{metric}});return rows.reduce((n,r)=>n+r.count,0);}
 finally{await prisma.$disconnect();}
}
async function totalHourlyViews(){const prisma=new PrismaClient();try{const rows=await prisma.visitorAggregate.findMany({where:{metric:{startsWith:'hour_',endsWith:'_browser_view'}}});return rows.reduce((n,r)=>n+r.count,0);}finally{await prisma.$disconnect();}}
test('HTTP HTML requests aggregate without consent, bots and private paths excluded',async({request})=>{
 const headers={Accept:'text/html,application/xhtml+xml','User-Agent':Chrome,'Sec-Fetch-Dest':'document'};
 const before=await total();
 const hit=await request.get('/en/panchanga',{headers});
 expect(hit.ok()).toBeTruthy();
 await expect.poll(async()=>await total()).toBeGreaterThanOrEqual(before+1);
 const counted=await total();
 const bot=await request.get('/en/panchanga',{headers:{...headers,'User-Agent':'Googlebot/2.1'}});
 expect(bot.ok()).toBeTruthy();
 await request.get('/en/account',{headers});
 await expect.poll(async()=>await total()).toBe(counted);
 // Domain root is served as a real English landing document and must be counted.
 const home=await request.get('/',{headers});
 expect(home.ok()).toBeTruthy();
 await expect.poll(async()=>await total()).toBeGreaterThanOrEqual(counted+1);
 const withHome=await total();
 await request.get('/en/panchanga',{headers:{...headers,Purpose:'prefetch'}});
 await expect.poll(async()=>await total()).toBe(withHome);
});
test('Anonymous source buckets count public HTML without duplicate users or private referrer storage',async({request})=>{
 const headers={Accept:'text/html,application/xhtml+xml',
  'User-Agent':Chrome,'Sec-Fetch-Dest':'document'};
 const before=await total('ref_google');
 const response=await request.get('/en/astrology/jyotish',{
  headers:{...headers,Referer:'https://www.google.com/search?q=PRIVATE_BIRTH_INPUT'}});
 expect(response.ok()).toBeTruthy();
 await expect.poll(async()=>await total('ref_google')).toBeGreaterThanOrEqual(before+1);
 const counted=await total('ref_google');
 const bot=await request.get('/en/astrology/jyotish',{
  headers:{...headers,'User-Agent':'Googlebot/2.1',Referer:'https://www.google.com/search?q=private'}});
 expect(bot.ok()).toBeTruthy();
 await expect.poll(async()=>await total('ref_google')).toBe(counted);
});

test('Consented page_view triggers one collector request with correct Measurement ID, no private params',async({page})=>{
 const outgoing=[];
 await page.route(/google-analytics\.com\/g\/collect/,async route=>{
  outgoing.push(route.request().url());
  await route.fulfill({status:204,body:''});
 });
 // A strict Google tag transport shim: model the native gtag Arguments
 // contract. Old array-based code must not pass this test. This still does
 // NOT prove Google accepted a real request.
 const js=`(()=>{const q=window.dataLayer||[];const emit=(a)=>{
  if(Object.prototype.toString.call(a)!=='[object Arguments]'||a[0]!=='event')return;const u=new URL('https://www.google-analytics.com/g/collect');
  u.searchParams.set('v','2');u.searchParams.set('tid','G-TEST123456');
  u.searchParams.set('en',a[1]);
  u.searchParams.set('dl',a[2]?.page_location||'https://galaxiora.com/en');
  fetch(u.toString(),{mode:'no-cors',keepalive:true}).catch(()=>{});
 };q.filter(a=>Object.prototype.toString.call(a)==='[object Arguments]').forEach(emit);const push=q.push.bind(q);
 q.push=(...args)=>{for(const a of args)emit(a);return push(...args);};})();`;
 await page.route(/googletagmanager\.com\/gtag\/js/,route=>route.fulfill({status:200,contentType:'application/javascript',body:js}));
 await page.goto('/en/privacy');
 await page.getByRole('button',{name:'Allow analytics'}).click();
 // /en is a 308 homepage alias and drops query parameters during redirect.
 // Assert GA4 on the actual indexable, canonical English tool route.
 await page.goto('/en/astrology/jyotish?ga4_debug=1&birthDate=private');
 await expect.poll(()=>outgoing.filter(x=>new URL(x).searchParams.get('en')==='page_view').length).toBe(1);
 await expect.poll(()=>outgoing.some(x=>new URL(x).searchParams.get('en')==='galaxiora_debug_ping')).toBe(true);
 expect(outgoing.every(x=>new URL(x).searchParams.get('tid')==='G-TEST123456')).toBe(true);
 expect(JSON.stringify(outgoing)).not.toContain('private');
 const queueTypes=await page.evaluate(()=>window.dataLayer.map(item=>Object.prototype.toString.call(item)));
 expect(queueTypes.every(type=>type==='[object Arguments]')).toBe(true);
 await expect.poll(()=>page.evaluate(()=>window.__galaxioraTagStatus)).toBe('request_observed');
 await page.evaluate(()=>window.dispatchEvent(new Event('galaxiora:analytics-choice')));
 await expect.poll(()=>outgoing.filter(x=>new URL(x).searchParams.get('en')==='page_view').length).toBe(1);
});
test('Rejection emits no real tracking and cannot be bypassed by tool event',async({page})=>{
 const calls=[];
 await page.route(/googletagmanager\.com|google-analytics\.com/,route=>{
  calls.push(route.request().url());return route.abort();
 });
 await page.goto('/uk/privacy');
 await page.getByRole('button',{name:'Залишити вимкненою'}).click();
 await page.goto('/uk');
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('galaxiora:growth',{detail:{name:'jyotish_chart_completed'}})));
 expect(calls).toHaveLength(0);
});

test('First-party browser aggregates are independent of Google and honor explicit choices',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('galaxiora-first-party-choice-v1'))localStorage.setItem('galaxiora-first-party-choice-v1','accepted');localStorage.setItem('galaxiora-analytics-choice-v1','rejected');});
 const events=[],google=[];page.on('request',r=>{if(/googletagmanager\.com|google-analytics\.com/.test(r.url()))google.push(r.url());});
 await page.route('**/api/analytics/event',async route=>{events.push(route.request().postDataJSON());await route.continue();});
 const beforeHour=await totalHourlyViews();
 const beforeLag=await total('browser_day_lag_00');
 const before=await total('browser_view'),beforeEntry=await total('browser_entry'),beforeNavigation=await total('browser_navigation');
 await page.goto('/en/astrology/jyotish?birthDate=private');
 await expect.poll(()=>events.filter(x=>x.metric==='browser_view').length).toBe(1);
 await expect.poll(()=>total('browser_view')).toBeGreaterThanOrEqual(before+1);
 expect(events.find(x=>x.metric==='browser_view')).toEqual({section:'jyotish',metric:'browser_view',consented:true});
 await expect.poll(()=>events.filter(x=>x.metric==='browser_day_lag_00').length).toBe(1);
 await expect.poll(()=>total('browser_day_lag_00')).toBeGreaterThanOrEqual(beforeLag+1);
 // Sum the bounded hour buckets instead of relying on the test's wall-clock hour.
 await expect.poll(totalHourlyViews).toBeGreaterThanOrEqual(beforeHour+1);
 await expect.poll(()=>total('browser_entry')).toBeGreaterThanOrEqual(beforeEntry+1);
 expect(events).toContainEqual({section:'jyotish',metric:'browser_entry',consented:true});
 await openMenu(page);await page.getByRole('link',{name:'Panchanga',exact:true}).first().click();
 await expect.poll(()=>events.filter(x=>x.metric==='browser_view'&&x.section==='panchanga').length).toBe(1);
 await expect.poll(()=>total('browser_navigation')).toBeGreaterThanOrEqual(beforeNavigation+1);
 expect(events).toContainEqual({section:'panchanga',metric:'browser_navigation',consented:true});
 await page.reload();
 await expect.poll(()=>events.filter(x=>x.metric==='browser_other_view'&&x.section==='panchanga').length).toBe(1);
 expect(events.filter(x=>x.metric.startsWith('browser_day_lag_')).length).toBe(1);
 expect(JSON.stringify(events)).not.toMatch(/birthDate|private|https?:|cookie/);
 expect(google).toHaveLength(0);
 await page.goto('/en/privacy');await page.getByRole('button',{name:'Decline first-party analytics'}).click();
 const old=events.length;await page.goto('/en/astrology/jyotish');await page.waitForTimeout(600);expect(events).toHaveLength(old);
});
test('Browser event endpoint rejects cross-origin, malformed and private data',async({request})=>{
 const headers={'Origin':'https://galaxiora.example','Sec-Fetch-Site':'same-origin','User-Agent':Chrome,'Content-Type':'application/json'};
 for(const [body,expected] of [[{section:'personal',metric:'browser_view',consented:true},400],[{section:'home',metric:'browser_view',consented:false},403],[{section:'home',metric:'browser_day_lag_00',consented:false},403],[{section:'home',metric:'browser_day_lag_32',consented:true},400],[{section:'aura',metric:'tool_success',consented:true,birth:'private'},400]]){
  const r=await request.post('/api/analytics/event',{headers,data:body});expect(r.status()).toBe(expected);
 }
 const r=await request.post('/api/analytics/event',{headers:{...headers,Origin:'https://evil.example'},data:{section:'home',metric:'browser_view',consented:true}});expect(r.status()).toBe(403);
});

test('Admin analytics: EN/UK, one source and one period at a time, hourly today, countries, no invented values',async({page})=>{
 // Deterministic read-only API fixture: this test verifies rendering, not admin authorization.
 const date='2026-12-04',base={views:28,entries:7,navigations:11,flowViews:28,interactions:5,browserDays:2,nextDay:0,returning:0,starts:0,successes:0,failures:0,authRequired:0,exports:0,internalClicks:0};
 const json=(route,value)=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(value)});
 await page.route('**/api/v1/admin/overview',route=>json(route,{generatedAt:date+'T10:00:00Z',accountActivity:{date,today:2,days7:7,days30:30},users:40,charts:0,subscribers:0,freeMembers:40,unpaidDrafts:0,tarotReadings:0,expertRequestsUnread:0,orders:[],ai:{requests:0,requestsWithTokenUsage:0,byProvider:[],costUsdReported:null}}));
 await page.route('**/api/v1/admin/traffic/visitor-analytics?days=*',route=>{const days=Number(new URL(route.request().url()).searchParams.get('days'));const daily=Array.from({length:days},(_,i)=>({date:new Date(Date.parse(date+'T00:00:00Z')+(i-days)*86400000).toISOString().slice(0,10),values:null}));return json(route,{status:'ok',days,source:'server_aggregate',period:'test',generatedAt:date+'T10:00:00Z',totals:{},bySection:{},caveat:'test fixture',stories:[{key:'af0ab29f',count:9,today:2,uk:'Карта 2027 року',en:'The card of 2027'}],observatory:{version:2,liveDate:date,liveObserved:true,observedDays:0,firstObserved:date,start:daily[0].date,end:daily.at(-1).date,complete:false,comparable:false,totals:{...base,views:0,flowViews:0,entries:0,navigations:0},previous:base,live:base,viewChange:null,returnRate:null,daily,bySection:{},liveBySection:{aura:12,jyotish:16},tools:{},liveTools:{},insights:[{code:'collect_baseline',observed:0,denominator:50}],audience:{unique:null,today:2,daily:daily.map(d=>({date:d.date,unique:null})),observedDays:0,complete:false},hourly:{date,hours:Array.from({length:24},(_,hour)=>({hour,views:hour===9?28:null,entries:hour===9?7:null,navigations:hour===9?11:null}))}}});});
 await page.route('**/api/v1/admin/traffic/growth-performance?days=*',route=>json(route,{days:Number(new URL(route.request().url()).searchParams.get('days')),gsc:{status:'ok',generatedAt:date,start:'2026-11-25',end:'2026-12-01',totals:{clicks:4,impressions:120,ctr:4/120,position:18.4},daily:[],countries:[{country:'US',value:20,clicks:3},{country:'UA',value:100,clicks:1}]},ga4:{status:'not_configured',generatedAt:date}}));
 await page.route('**/api/v1/admin/traffic/realtime',route=>json(route,{status:'not_configured',activeUsers30m:null,sessions7d:null,sessionStatus:'not_configured',generatedAt:date,provider:'ga4_data_api'}));
 await page.route('**/api/v1/news/admin/health',route=>json(route,{generatedAt:date+'T10:00:00Z',enabled:true,articleCount:28,publishers:0,registeredSources:0,untranslated:0,unsummarized:0,unillustrated:0,discoveredSources:[],sources:[],history:[],byTopic:[],last:null,editorialAiConfigured:false}));
 for(const [locale,today,views,unique,month,countries,usa] of [['en','Today','Page views','Unique browsers','Month','Countries','United States'],['uk','Сьогодні','Перегляди сторінок','Унікальні браузери','Місяць','Країни','Сполучені Штати']]){
  await page.setViewportSize({width:390,height:844});await page.goto('/'+locale+'/admin');
  const all=page.getByTestId('admin-live-traffic'),panel=page.getByTestId('analytics-key-metrics');await expect(panel).toBeVisible();
  await expect(page.getByTestId('owner-browser')).toHaveAttribute('aria-checked','true');
  await all.getByRole('button',{name:today,exact:true}).click();
  await expect(panel.getByRole('button',{name:new RegExp(unique)})).toContainText('2');
  await panel.getByRole('button',{name:new RegExp(views)}).click();
  await expect(panel.getByRole('img',{name:views,exact:true}).locator('[title="09:00: 28"]')).toBeVisible();
  await expect(panel.getByRole('img',{name:views,exact:true}).locator('[title="13:00: —"]')).toHaveCount(1);
  await all.getByRole('button',{name:month,exact:true}).click();
  await expect(panel.getByRole('button',{name:new RegExp(views)})).toContainText('—');
  await all.getByRole('button',{name:locale==='uk'?'Запити до сервера':'Server requests',exact:true}).click();
  await expect(all).toContainText(locale==='uk'?'Карта 2027 року9':'The card of 20279');
  await all.getByRole('button',{name:countries,exact:true}).click();
  await expect(page.getByTestId('countries-search')).toContainText(usa);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(392);
  await page.locator('a[href="#news"]').click();
  const diagnostics=page.getByTestId('news-admin-diagnostics');await expect(diagnostics).toBeVisible();await expect(diagnostics.getByTestId('news-growth-priorities')).toContainText('SCD 2.1');
  await expect(diagnostics.locator('tbody').first().locator('tr')).toHaveCount(8);
 }
});
