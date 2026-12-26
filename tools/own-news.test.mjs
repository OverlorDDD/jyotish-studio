import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {todayNotes,cardOfDay,moonLight,QUESTIONS,TITHI_NOTE,nextLunation} from '../apps/web/lib/today-notes.ts';
import {eventForSigns} from '../apps/web/lib/event-signs.ts';
import {existsSync,readdirSync} from 'node:fs';
import {COVERS,cardsInTitle,eventCover,reportCover,storyCover} from '../apps/web/lib/news-cover.ts';
import {plainEvent,plainLine} from '../apps/web/lib/event-plain.ts';
import {GOCHARA} from '../apps/web/lib/sky/vedic-texts.ts';
import {NEWS_TOPICS} from '../apps/web/lib/news-public.ts';
import {isIndexable} from '../apps/web/lib/index-policy.ts';
import {shiftDate} from '../apps/web/lib/sky/day-sky.ts';
import {TAROT_LIBRARY,tarotCardBySlug} from '../apps/web/lib/tarot-meanings.ts';
import {YOGA_PRACTICES} from '../apps/web/lib/yoga-content.ts';
import {nakshatraBySlug} from '../apps/web/lib/nakshatra-guides.ts';
const start='2026-12-25',days=n=>Array.from({length:n},(_,i)=>shiftDate(start,i));
test('own news: every topic except Tarot gets one note a day, Tarot gets a card',()=>{
 for(const d of days(60)){
  const notes=todayNotes(d);
  assert.deepEqual([...notes.map(n=>n.topic),'tarot'].sort(),[...NEWS_TOPICS].sort(),d);
  for(const n of notes)for(const k of ['uk','en'])for(const t of [n.kicker,n.title,n.text,n.link]){assert.ok(t[k]?.length>1,d+n.topic);assert.doesNotMatch(t[k],/undefined|NaN/);}
  for(const n of notes){const [a,b]=n.href.split('/');if(a==='yoga')assert.ok(YOGA_PRACTICES.some(p=>p.slug===b),n.href);if(a==='nakshatra')assert.ok(nakshatraBySlug(b));}
 }
 assert.equal(QUESTIONS.length,21);assert.equal(TITHI_NOTE.length,16);
});
test('own news: 78 cards in 78 days, each with a page',()=>{
 const cards=days(78).map(cardOfDay);
 assert.equal(new Set(cards.map(c=>c.id)).size,TAROT_LIBRARY.length);
 for(const c of cards)assert.ok(tarotCardBySlug(c.slug));
});
test('own news: Moon light matches the lunations',()=>{
 assert.ok(moonLight(Date.parse('2026-12-24T01:28:00Z'))>=99);
 const n=nextLunation(start);assert.deepEqual([n.kind,n.date],['new','2027-01-07']);
 assert.ok(moonLight(Date.parse('2027-01-07T20:24:00Z'))<=1);
});
test('own news: an event has twelve different houses and never a line for an unknown body',()=>{
 for(const e of [{kind:'sidereal_ingress',body:'Venus',toSign:8,atUtc:'2027-01-01T17:52:00Z'},{kind:'new_moon',atUtc:'2027-01-07T20:24:00Z'},{kind:'retrograde_station',body:'Mars',sign:5,atUtc:'2027-01-10T12:00:00Z'},{kind:'lunar-eclipse',atUtc:'2027-02-20T23:13:00Z'}]){
  const rows=eventForSigns(e);
  assert.equal(new Set(rows.map(r=>r.house)).size,12,e.kind);assert.equal(new Set(rows.map(r=>r.text.uk)).size,12);
 }
 assert.equal(eventForSigns({kind:'sidereal_ingress',body:'Venus',toSign:8,atUtc:'2027-01-01T17:52:00Z'})[7].house,1);
 assert.equal(eventForSigns({kind:'sidereal_ingress',body:'Pluto',toSign:8,atUtc:'2027-01-01T17:52:00Z'}),null);
 assert.equal(eventForSigns({kind:'first_quarter',atUtc:'2027-01-01T17:52:00Z'}),null);
});
test('own news: other publishers are gone from pages, RSS and index; the course is on every page',()=>{
 const read=p=>readFileSync(new URL('../apps/web/'+p,import.meta.url),'utf8');
 assert.match(read('app/[locale]/news/[slug]/page.tsx'),/if\(!isOwn\(item\)\)permanentRedirect/);
 assert.match(read('app/[locale]/news/rss.xml/route.ts'),/scope:'own'/);
 assert.equal(isIndexable('community'),false);assert.equal(isIndexable('news'),true);assert.equal(isIndexable('news/tarot'),false);
 assert.match(read('app/components/PortalShell.tsx'),/languagePath!=='academy'&&<CourseStrip/);
});
test('news front: every picture exists, matches its subject and repeats only when it must',()=>{
 const dir=new URL('../apps/web/public/news/covers/',import.meta.url);
 for(const n of COVERS)for(const f of [n+'.webp',n+'-sm.webp'])assert.ok(existsSync(new URL(f,dir)),f);
 assert.equal(readdirSync(dir).length,COVERS.length*2,'no unused files');
 assert.equal(eventCover({kind:'sidereal_ingress',body:'Venus'}),'venus');assert.equal(eventCover({kind:'new_moon'}),'moon-new');
 assert.match(storyCover({id:'a1b2c3d4',topic:'astrology',titleEn:'Mars in Virgo and a purchase'}).src,/mars/);
 assert.deepEqual(cardsInTitle('Page of Pentacles and The World').map(c=>c.id),['pentacles-page','major-world']);
 assert.equal(storyCover({id:'a1b2c3d4',topic:'tarot',titleEn:'Page of Pentacles and The World'}).cards.length,2);
 const used=new Set(),seen=['1','2','3','4'].map(i=>storyCover({id:i,topic:'yoga',titleEn:'x'},used).src);assert.equal(new Set(seen).size,4);
 assert.match(reportCover('week','2026-12-28').src,/sign-sagittarius/);assert.match(reportCover('week','2027-01-18').src,/sign-capricorn/);
 for(const t of NEWS_TOPICS)assert.ok(storyCover({id:'ff',topic:t,titleEn:''}).src);
});
test('news front: events are told without terms',()=>{
 for(const [body,list] of Object.entries(GOCHARA))if(body!=='Rahu')for(const t of list){const p=plainLine(t);
  assert.doesNotMatch(p.uk,/Шукра|Будга|Мангал|Сур’я|Гуру|Шані| у? ?восьмому/,p.uk);assert.doesNotMatch(p.en,/Shukra|Budha|Mangal|Surya|Guru|Shani|in the (second|eighth)/,p.en);assert.match(p.uk,/^\p{Lu}/u);}
 for(const body of ['Sun','Mercury','Venus','Mars','Jupiter','Saturn'])for(let s=1;s<=12;s++){const p=plainEvent({kind:'sidereal_ingress',body,toSign:s,atUtc:'2027-01-01T17:52:00Z'});assert.ok(p&&!/undefined/.test(JSON.stringify(p)));}
 assert.match(plainEvent({kind:'retrograde_station',body:'Venus',atUtc:'2027-01-01T17:52:00Z'}).title.uk,/^Ретроградна Венера/);
 assert.equal(plainEvent({kind:'sidereal_ingress',body:'Pluto',toSign:3,atUtc:'2027-01-01T17:52:00Z'}),null);
});
