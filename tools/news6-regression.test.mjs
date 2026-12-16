import test from 'node:test';
import assert from 'node:assert/strict';
import {DAY,THREE_HOURS,semanticCapacity,choosePublicationRows,SEMANTIC_MAX_DAY,SEMANTIC_PENDING_LIMIT,SEMANTIC_OLDER_DAY,SEMANTIC_OLDER_THREE_HOURS,SEMANTIC_FRESH_PENDING_RESERVE,SEMANTIC_FRESH_CHAR_HEADROOM} from '../apps/api/src/news/semantic-capacity.ts';
import {TOPICS,smartNewsTopic,kyivNewsDayStart} from '../apps/api/src/news-domain.ts';
import {collapseNewsEvents,sameNewsEvent} from '../apps/api/src/news-quality.ts';
import {freshHighlights,fetchOwnNewsIndex,storySlug} from '../apps/web/lib/news-public.ts';
import {ownStorySitemapEntries} from '../apps/web/lib/news-sitemap.ts';
import {publicTitleForLocale} from '../apps/api/src/news-localization.ts';

const H=3600000,M=60000;
const T=Date.parse('2026-12-15T16:21:00Z');
const date=x=>new Date(x);
const candidate=(id,at,kind='news',n=0)=>({urlHash:id,sourceKey:'source-'+n,topic:TOPICS[n%8],publishedAt:date(at),kind,estimatedChars:150,data:{source:'Publisher '+n}});
const choose=(rows,at,inserted,pending=0,chars=100000)=>{
 const policy=semanticCapacity(inserted,pending,date(at));
 return choosePublicationRows(rows,TOPICS,policy.capacity,chars,()=>100,date(at),policy);
};
test('old RC1 saturation remains fail closed at cutover; natural recovery at exactly 24h',()=>{
 const old=Array.from({length:80},()=>({discoveredAt:date(T),publishedAt:date(T-DAY-1)}));
 const full=semanticCapacity(old,1,date(T+23*H));
 assert.equal(full.capacity,0);assert.equal(full.reason,'daily_cap');assert.equal(full.nextDaySlotAt,date(T+DAY).toISOString());
 const recovered=semanticCapacity(old,1,date(T+DAY));
 assert.equal(recovered.capacity,12);assert.equal(recovered.olderCapacity,2);
});
test('all three older types share the same 3h and day quotas; pending and chars reserved',()=>{
 const archive=Array.from({length:50},(_,i)=>candidate('a'+i,T-DAY-1,['event','news','evergreen'][i%3],i%8));
 for(const kind of ['event','news','evergreen']){
  const r=archive.filter(x=>x.kind===kind);
  assert.equal(choose(r,T,[]).length,2);
 }
 const first=choose(archive,T,[]);
 const stored=first.map(x=>({publishedAt:x.publishedAt,discoveredAt:date(T)}));
 assert.equal(choose(archive,T+THREE_HOURS-1,stored).length,0);
 assert.equal(choose(archive,T+THREE_HOURS,stored).length,2);
 assert.equal(choose(archive,T,[],SEMANTIC_PENDING_LIMIT-SEMANTIC_FRESH_PENDING_RESERVE).length,0);
 assert.equal(choose(archive,T,[],0,SEMANTIC_FRESH_CHAR_HEADROOM).length,0);
 const fresh=Array.from({length:5},(_,i)=>candidate('f'+i,T-10*M,'news',i));
 assert.equal(choose([...archive,...fresh],T,[],12).length,5);
 assert.equal(choose(fresh,T,[],0,SEMANTIC_FRESH_CHAR_HEADROOM).length,5);
});
test('old quota is measured at insertion, not by current age; future candidate rejected',()=>{
 const stored=[{publishedAt:date(T-DAY+100),discoveredAt:date(T)}];
 const p=semanticCapacity(stored,0,date(T+1000));
 assert.equal(p.dayUsed,1);assert.equal(p.olderDayUsed,0);
 assert.equal(choose([candidate('future',T+1)],T,[]).length,0);
});
for(const days of [3,7,30])test(days+'d simulated 15-minute cycles: startup archive cannot starve 40 fresh/day',()=>{
 const archive=Array.from({length:1000},(_,i)=>candidate('old'+i,T-DAY-1000000-i, ['event','news','evergreen'][i%3],i%20));
 let pool=[...archive,...Array.from({length:15},(_,i)=>candidate('initial'+i,T,'news',i))],stored=[],seen=new Set(),freshSeen=0,maxLatency=0;
 const totalHours=days*24;
 for(let k=0;k<=totalHours*4;k++){
  const at=T+k*15*M;
  if(k%12===2&&k<totalHours*4-2)for(let j=0;j<5;j++)pool.push(candidate('fresh'+k+'-'+j,at,'news',(k+j)%17));
  // Simulate temporary translator trouble and replay after restart. No provider
  // calls; persisted rows are the only state used for the actual quota.
  const pending=k===3?24:0,chars=k===3?0:100000;
  const picked=choose(pool.filter(x=>!seen.has(x.urlHash)),at,stored,pending,chars);
  for(const x of picked){
   assert.ok(!seen.has(x.urlHash));seen.add(x.urlHash);
   stored.push({publishedAt:x.publishedAt,discoveredAt:date(at)});
   if(x.urlHash.startsWith('initial')||x.urlHash.startsWith('fresh')){freshSeen++;maxLatency=Math.max(maxLatency,at-+x.publishedAt);}
  }
  const post=semanticCapacity(stored,0,date(at));
  assert.ok(post.dayUsed<=SEMANTIC_MAX_DAY);assert.ok(post.olderDayUsed<=SEMANTIC_OLDER_DAY);
  assert.ok(post.olderThreeHoursUsed<=SEMANTIC_OLDER_THREE_HOURS);
  if(k%96===0)stored=structuredClone(stored);
 }
 const expected=pool.filter(x=>x.urlHash.startsWith('initial')||x.urlHash.startsWith('fresh')).length;
 assert.equal(freshSeen,expected);
 assert.ok(maxLatency<=30*M,'fresh latency exceeded two cycles: '+maxLatency);
 console.log('NEWS6_SIMULATION',JSON.stringify({days,cycles:totalHours*4+1,fresh:freshSeen,older:stored.length-freshSeen,maxLatencyMinutes:maxLatency/M}));
});
test('Kyiv midnight and DST are separate from rolling quota',()=>{
 for(const [at,expected] of [['2026-12-16T01:00:00Z','2026-12-15T22:00:00.000Z'],['2026-03-29T12:00:00Z','2026-03-28T22:00:00.000Z'],['2026-10-25T12:00:00Z','2026-10-24T21:00:00.000Z']]){
  assert.equal(kyivNewsDayStart(date(at)).toISOString(),expected);
 }
 const last=date('2026-12-15T21:59:00Z'),now=date('2026-12-15T22:01:00Z');
 assert.equal(semanticCapacity([{publishedAt:last,discoveredAt:last}],0,now).dayUsed,1);
});
test('12 distinct horoscope signs remain distinct even with identical translations',()=>{
 const signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
 const rows=signs.map((sign,i)=>({id:String(i),url:'https://example.org/'+sign,title:sign+' 2027 Year Ahead Horoscope: Your Forecast for Love, Career and Personal Growth',topic:'astrology',source:'The AstroTwins',publishedAt:date(T),titleUk:'Гороскоп на 2027 рік: любов, кар’єра та особистісний розвиток'}));
 assert.equal(collapseNewsEvents(rows).length,12);
 assert.equal(sameNewsEvent(rows[0],{...rows[0],id:'next',url:'https://example.org/other',title:rows[0].title.replace('2027','2028')}),false);
 const eclipse={id:'a',title:'December 4 lunar eclipse visible across Europe and Asia',topic:'astronomy',source:'A',publishedAt:date(T)};
 assert.equal(sameNewsEvent(eclipse,{...eclipse,id:'b',source:'B'}),true);
 assert.equal(sameNewsEvent(eclipse,{...eclipse,id:'c',source:'Galaxiora'}),false);
});
test('explicit Vedic taxonomy disambiguates legacy AstroSage but not unrelated topics or untrusted sources',()=>{
 const data={url:'https://horoscope.astrosage.com/sun-transit-in-sagittarius-impact-on-12-signs/',title:'Sun Transit In Sagittarius: Impact On 12 Zodiac Signs',source:'AstroSage Magazine',language:'en',publishedAt:date(T),hint:'jyotish',curatedSource:true,categories:['Horoscope','Vedic Astrology']};
 assert.equal(smartNewsTopic(data)?.primary,'jyotish');
 assert.equal(smartNewsTopic({...data,categories:['Horoscope']})?.primary,'astrology');
 assert.equal(smartNewsTopic({...data,curatedSource:false})?.primary,'astrology');
 assert.equal(smartNewsTopic({...data,title:'Yoga poses and asana practice for beginners'})?.primary,'yoga');
});
test('Hindi and mixed-script titles cannot bypass existing public locale guards',()=>{
 assert.equal(publicTitleForLocale({title:'Sun transit राशिफल',language:'hi'},'en'),null);
 assert.equal(publicTitleForLocale({title:'Sun transit',language:'en'},'en'),'Sun transit');
});
test('fresh highlights diversify without dropping access to more stories',()=>{
 const items=Array.from({length:48},(_,i)=>({topic:TOPICS[i%8],source:i<30?'Dominant':'Publisher '+i,id:i}));
 const picked=freshHighlights(items,8);
 assert.equal(picked.length,8);assert.ok(picked.filter(x=>x.source==='Dominant').length<=2);
 assert.equal(new Set(picked.map(x=>x.topic)).size,8);
 assert.equal(freshHighlights(items.slice(0,12),8).length,8);
});
test('own sitemap keyset pagination includes >48 and localizable sky stories with missing titleEn',async()=>{
 const orig=globalThis.fetch;
 const stories=Array.from({length:125},(_,i)=>({id:String(i).padStart(8,'0')+'-test',sourceKind:'own',source:'Galaxiora',title:'Повня',titleUk:'Повня',titleEn:null,language:'uk',event:{kind:'full_moon',atUtc:'2026-12-16T12:00:00Z'}}));
 const seen=[];
 globalThis.fetch=async url=>{
  const cursor=new URL(url).searchParams.get('cursor');seen.push(cursor);
  const start=cursor?100:0;
  return new Response(JSON.stringify({items:stories.slice(start,start+100),nextCursor:start?null:stories[99].id}),{status:200});
 };
 try{
  const got=await fetchOwnNewsIndex();assert.equal(got.length,125);assert.equal(seen.length,2);
  assert.equal(new Set(got.map(x=>storySlug(x,'en'))).size,125);
  const links=ownStorySitemapEntries([...got,{...got[0],id:'external',sourceKind:'news',source:'Publisher'}],'https://galaxiora.com');
  assert.equal(links.length,250);
  assert.equal(links.filter(x=>x.url.includes('/en/')).length,125);
  assert.equal(links[0].alternates.languages.en,links[1].url);
  assert.equal(links[1].alternates.languages.uk,links[0].url);
  assert.ok(links[1].url.endsWith(storySlug(got[0],'en')));
 }finally{globalThis.fetch=orig;}
});
