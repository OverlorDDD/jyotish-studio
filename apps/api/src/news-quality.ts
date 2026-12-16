/** Conservative source-preserving news event grouping. No LLM, no new persistence. */
export type QualityArticle={
 id:string;topic:string;title:string;titleUk?:string|null;titleEn?:string|null;url?:string;source:string;
 publishedAt:Date;publishedAccuracy?:string|null;imageUrl?:string|null;
 summaryUk?:string|null;summaryEn?:string|null;feedDescription?:string|null;summary?:string|null
};
const STOP=new Set(['about','again','after','from','with','their','today','latest','news',
 'guide','explained','traditional','through','these','those','tarot','yoga','astrology',
 'jyotish','vedic','what','your','the','and','for','україна','сьогодні','новини',
 'практика','традиції','астрологія','джйотіш','йога','таро','для','про','щодо']);
const MONTHS=new Map(['january|січня','february|лютого','march|березня','april|квітня','may|травня','june|червня','july|липня','august|серпня','september|вересня','october|жовтня','november|листопада','december|грудня'].flatMap((names,i)=>names.split('|').map(name=>[name,i+1] as const)));
// Keep named entities separate from generic title similarity. These are
// deliberately conservative, exact bilingual terms (not stemming all prose).
const SIGN_TERMS=[
 ['aries','овен','овна','овні'],['taurus','телець','тельця','тельці'],['gemini','близнюки','близнюків','близнюках'],
 ['cancer','рак','рака','раку'],['leo','лев','лева','леві'],['virgo','діва','діви','діві'],
 ['libra','терези','терезів','терезах'],['scorpio','скорпіон','скорпіона','скорпіоні'],
 ['sagittarius','стрілець','стрільця','стрільці'],['capricorn','козоріг','козорога','козерозі','козорозі'],
 ['aquarius','водолій','водолія','водолії'],['pisces','риби','риб','рибах']
];
const PLANET_TERMS=[['mercury','меркурій','меркурія'],['venus','венера','венери'],['mars','марс','марса'],
 ['jupiter','юпітер','юпітера'],['saturn','сатурн','сатурна'],['uranus','уран','урана'],
 ['neptune','нептун','нептуна'],['pluto','плутон','плутона'],['sun','сонце','сонця'],['moon','місяць','місяця']];
const identify=(tokens:string[],groups:string[][])=>new Set(groups.flatMap((names,i)=>names.some(n=>tokens.includes(n))?[i]:[]));
type TitleEvidence={words:Set<string>;months:Set<number>;days:Set<string>;years:Set<number>;signs:Set<number>;planets:Set<number>};
const tokensCache=new WeakMap<object,TitleEvidence[]>();
function evidence(text:string):TitleEvidence{
 const normalized=text.toLowerCase().normalize('NFKC');
 const words=new Set((normalized.match(/[\p{L}\p{N}]{3,}/gu)||[]).filter(x=>!STOP.has(x)));
 const months=new Set<number>(),days=new Set<string>(),years=new Set<number>();
 const tokens=normalized.match(/[\p{L}]+|\d+/gu)||[];
 const day=(value:string|undefined)=>value&&/^\d{1,2}$/.test(value)&&Number(value)>=1&&Number(value)<=31?Number(value):null;
 const year=(value:string|undefined)=>value&&/^(?:19|20)\d{2}$/.test(value)?Number(value):null;
 for(let i=0;i<tokens.length;i++){
  const month=MONTHS.get(tokens[i]);if(!month)continue;
  months.add(month);
  const prev=/^(st|nd|rd|th)$/.test(tokens[i-1]||'')?tokens[i-2]:tokens[i-1];
  const d=day(tokens[i+1])??day(prev);
  if(d!==null)days.add(month+':'+d);
  const y=year(tokens[i+1])??year(tokens[i+2])??(/^(st|nd|rd|th)$/.test(tokens[i+2]||'')?year(tokens[i+3]):null);
  if(y!==null)years.add(y);
 }
 for(const m of normalized.matchAll(/(?:^|[^\p{L}\p{N}])((?:19|20)\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?=$|[^\p{L}\p{N}])/gu)){
  const mo=Number(m[2]);months.add(mo);days.add(mo+':'+Number(m[3]));years.add(Number(m[1]));
 }
 // An explicit standalone year is also meaningful without a month.
 for(const m of normalized.matchAll(/(?:^|[^\p{L}\p{N}])((?:19|20)\d{2})(?=$|[^\p{L}\p{N}])/gu))years.add(Number(m[1]));
 return {words,months,days,years,signs:identify(tokens,SIGN_TERMS),planets:identify(tokens,PLANET_TERMS)};
}
function wordSets(row:QualityArticle):TitleEvidence[]{
 const old=tokensCache.get(row);if(old)return old;
 const sets=[row.title,row.titleUk||'',row.titleEn||''].filter(Boolean).map(evidence);
 tokensCache.set(row,sets);return sets;
}
function conflictsOnDate(a:TitleEvidence,b:TitleEvidence){
 const disjoint=<T>(x:Set<T>,y:Set<T>)=>x.size>0&&y.size>0&&![...x].some(t=>y.has(t));
 return disjoint(a.months,b.months)||disjoint(a.days,b.days)||disjoint(a.years,b.years);
}
function conflictsOnEntities(a:TitleEvidence,b:TitleEvidence,topic:string){
 const different=(x:Set<number>,y:Set<number>)=>x.size>0&&y.size>0&&(x.size!==y.size||[...x].some(t=>!y.has(t)));
 if(topic==='astrology'||topic==='jyotish')return different(a.signs,b.signs)||different(a.planets,b.planets);
 if(topic==='astronomy')return different(a.planets,b.planets);
 return false;
}
export function sameNewsEvent(a:QualityArticle,b:QualityArticle):boolean{
 if(a.id===b.id)return true;
 if(a.topic!==b.topic||/^Galaxiora\b/.test(a.source)!==/^Galaxiora\b/.test(b.source))return false;
 const delta=Math.abs(a.publishedAt.getTime()-b.publishedAt.getTime());
 if(!Number.isFinite(delta)||delta>72*3600000)return false;
 if(a.url&&b.url&&a.url===b.url)return true;
 const ae=wordSets(a),be=wordSets(b);
 // A matching translation must not erase a conflict in original dates.
 if(ae[0]&&be[0]&&(conflictsOnDate(ae[0],be[0])||conflictsOnEntities(ae[0],be[0],a.topic)))return false;
 for(const at of ae)for(const bt of be){
  const x=at.words,y=bt.words;
  if(x.size<4||y.size<4||conflictsOnDate(at,bt)||conflictsOnEntities(at,bt,a.topic))continue;
  const common=[...x].filter(w=>y.has(w)).length;
  if(common>=4&&common/Math.min(x.size,y.size)>=0.75&&
   common/(x.size+y.size-common)>=0.5)return true;
 }
 return false;
}
/** Retain the highest-ranked (or newest in Latest) source; never change the DB. */
export function collapseNewsEvents<T extends QualityArticle>(items:readonly T[],prefer?:(candidate:T,previous:T)=>boolean):T[]{
 const seen=new Map<string,{anchor:T;chosen:T;index:number}[]>();
 for(let index=0;index<items.length;index++){
  const row=items[index],peers=seen.get(row.topic)||[];
  // Never move the match anchor: a chain of near matches cannot fuse events.
  const match=peers.find(previous=>sameNewsEvent(previous.anchor,row));
  if(match){if(prefer?.(row,match.chosen)){match.chosen=row;match.index=index;}continue;}
  peers.push({anchor:row,chosen:row,index});seen.set(row.topic,peers);
 }
 return [...seen.values()].flat().sort((a,b)=>a.index-b.index).map(x=>x.chosen);
}
export function newsQualitySnapshot(items:readonly QualityArticle[],now=Date.now()){
 const retained=collapseNewsEvents(items);
 return {sampledArticles:items.length,visibleAfterGrouping:retained.length,
  duplicatePresentationsAvoided:items.length-retained.length,
  sampledPublishers:new Set(items.map(x=>x.source)).size,
  sampledTopics:new Set(items.map(x=>x.topic)).size,
  within48Hours:items.filter(x=>now>=x.publishedAt.getTime()&&now-x.publishedAt.getTime()<=48*3600000).length,
  missingUkrainianTitles:items.filter(x=>!x.titleUk).length,
  missingGroundedPreviews:items.filter(x=>!x.summaryUk&&!x.summaryEn&&!x.feedDescription&&!x.summary).length,
  noApprovedImage:items.filter(x=>!x.imageUrl).length,
  observedNotPublisherDated:items.filter(x=>x.publishedAccuracy==='observed').length,
  scope:'latest 600 published candidates; no live licensing or SLO claim'};
}
