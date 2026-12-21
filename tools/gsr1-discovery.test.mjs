import test from 'node:test';
import assert from 'node:assert/strict';
import {dailySignals,editionStart,signalCache,storyEntries,validInstant} from '../apps/web/lib/sitemap-evidence.ts';
const day='2026-12-21',midnight='2026-12-20T22:00:00.000Z',base='https://galaxiora.com';
const texts={uk:'Прогноз',en:'Forecast'};
function batch(system,date){
 return {system,date,signs:Array.from({length:12},(_,i)=>({system,date,sign:i+1,headline:{...texts},intro:{...texts}}))};
}
test('Kyiv edition timestamps use the offset at midnight, including both clock changes',()=>{
 assert.equal(editionStart(day),midnight);
 assert.equal(editionStart('2026-03-29'),'2026-03-28T22:00:00.000Z');
 assert.equal(editionStart('2026-03-30'),'2026-03-29T21:00:00.000Z');
 assert.equal(editionStart('2026-10-25'),'2026-10-24T21:00:00.000Z');
 assert.equal(editionStart('2026-10-26'),'2026-10-25T22:00:00.000Z');
 assert.equal(editionStart('2026-02-30'),undefined);
});
test('100 verified daily routes share the publication boundary, not tomorrow or request time',async()=>{
 const out=await dailySignals(day,async(s,d)=>batch(s,d));
 assert.equal(out.size,100);
 assert.equal(out.get('/uk/horoscope/vedic/capricorn/tomorrow'),midnight);
 assert.equal(out.get('/en/horoscope'),midnight);
 assert.deepEqual([...new Set(out.values())],[midnight]);
 for(const suffix of ['/aries/week','/aries/month','/aries/2027','/compatibility','/my-sign'])assert.ok(!out.has('/uk/horoscope'+suffix));
});
test('no current stamp for stale, misordered, unavailable or untranslated batches',async()=>{
 const out=await dailySignals(day,async(s,d)=>{
  if(s==='western'&&d===day)throw Error('fixture');
  const r=batch(s,d);
  if(s==='western')r.date=day;
  else if(d===day)r.signs.reverse();
  else r.signs[11].headline.en='';
  return r;
 });
 assert.equal(out.size,12);
 assert.ok([...out.keys()].every(k=>k.startsWith('/uk/horoscope/vedic/')&&k.endsWith('/tomorrow')));
});
test('concurrent requests are coalesced, crossing Kyiv midnight forces a new edition',async()=>{
 let calls=0;
 const read=signalCache(async(s,d,timeout)=>{assert.ok(timeout<=2200);calls++;return batch(s,d);});
 const at=new Date('2026-12-21T21:59:59Z');
 await Promise.all([read(at),read(at),read(at)]);
 assert.equal(calls,4);
 const fresh=await read(new Date('2026-12-21T22:00:01Z'));
 assert.equal(calls,8);
 assert.equal(fresh.get('/uk/horoscope'),'2026-12-21T22:00:00.000Z');
});
const now=Date.parse('2026-12-21T12:00:00Z');
const own={id:'aaaabbbb-test',sourceKind:'own',source:'Galaxiora',publishedAt:midnight,title:'Sky calendar',titleUk:'Календар неба'};
test('pair stories by identity across locales and preserve exact localized slugs',()=>{
 const arr=storyEntries(base,[own,own],[own],now);
 assert.equal(arr.length,2);
 const [uk,en]=arr;
 assert.match(uk.url,/uk\/news\/kalendar-neba-aaaabbbb$/);
 assert.match(en.url,/en\/news\/sky-calendar-aaaabbbb$/);
 for(const row of arr)assert.deepEqual(row.alternates.languages,{uk:uk.url,en:en.url,'x-default':en.url});
 const single=storyEntries(base,[own],[],now);
 assert.deepEqual(single[0].alternates.languages,{uk:uk.url});
});
test('no syndicated, future or invalid posts, and no invented timestamp',()=>{
 for(const change of [{sourceKind:'news',source:'Agency'},{publishedAt:'2026-12-22'}, {publishedAt:'invalid'}, {id:'oops'},{portalPublishedAt:'2026-12-22'}])
  assert.deepEqual(storyEntries(base,[{...own,...change}],[],now),[]);
 assert.equal(validInstant('2026-12-24',now),undefined);
 assert.equal(validInstant(undefined,now),undefined);
});
