/** NEWS6: bounded rolling capacity, independent of the scheduler clock/day.
 * Classify quota by age ON INSERT, not by current age. Both persisted dates
 * are original V3 insertion fields; no change to existing records. */
export const DAY=86400000,THREE_HOURS=3*3600000;
export const SEMANTIC_MAX_CYCLE=12,SEMANTIC_MAX_DAY=80,SEMANTIC_PENDING_LIMIT=24;
export const SEMANTIC_OLDER_DAY=16,SEMANTIC_OLDER_THREE_HOURS=2,SEMANTIC_FRESH_PENDING_RESERVE=8;
// Metadata-only headlines: preserve accrued translation headroom for later fresh work.
// This is not a provider reservation or a change to the Azure monthly limit.
export const SEMANTIC_FRESH_CHAR_HEADROOM=4800;
export type InsertedDate={publishedAt:Date;discoveredAt:Date};
export function semanticCapacity(rows:readonly InsertedDate[],pending:number,now:Date){
 const at=+now;
 const dayRows=rows.filter(r=>+r.discoveredAt>at-DAY&&+r.discoveredAt<=at);
 const old=dayRows.filter(r=>+r.discoveredAt-+r.publishedAt>DAY);
 const recentOld=old.filter(r=>+r.discoveredAt>at-THREE_HOURS);
 const dailyFree=Math.max(0,SEMANTIC_MAX_DAY-dayRows.length);
 const pendingFree=Math.max(0,SEMANTIC_PENDING_LIMIT-pending);
 const capacity=Math.min(SEMANTIC_MAX_CYCLE,dailyFree,pendingFree);
 const oldQuota=Math.max(0,Math.min(SEMANTIC_OLDER_DAY-old.length,SEMANTIC_OLDER_THREE_HOURS-recentOld.length));
 const olderCapacity=Math.min(capacity,oldQuota,Math.max(0,pendingFree-SEMANTIC_FRESH_PENDING_RESERVE));
 const next=(list:readonly InsertedDate[],span:number,cap:number)=>{
  if(list.length<cap)return null;
  const sorted=list.map(r=>+r.discoveredAt+span).sort((a,b)=>a-b);
  return new Date(sorted[list.length-cap]).toISOString();
 };
 return {capacity,olderCapacity,pendingFree,dailyFree,dayUsed:dayRows.length,olderDayUsed:old.length,olderThreeHoursUsed:recentOld.length,
  pending,nextDaySlotAt:next(dayRows,DAY,SEMANTIC_MAX_DAY),nextOlderDaySlotAt:next(old,DAY,SEMANTIC_OLDER_DAY),
  nextOlderThreeHoursSlotAt:next(recentOld,THREE_HOURS,SEMANTIC_OLDER_THREE_HOURS),
  reason:!dailyFree?'daily_cap':!pendingFree?'pending_cap':!olderCapacity?'older_cap_or_reserve':'available'};
}
export type SemanticDateCapacity=ReturnType<typeof semanticCapacity>;
type Prepared<T extends string>={topic:T;urlHash:string;sourceKey:string;publishedAt:Date;kind:string;estimatedChars:number;data:{source:string}};
/** The actual production selection loop (testable without Prisma/network).
 * Fresh rows consume the shared quota FIRST; old rows cannot consume the
 * fresh translation queue/headroom even AFTER fresh rows were selected. */
export function choosePublicationRows<T extends string,R extends Prepared<T>>(rows:readonly R[],topics:readonly T[],
 limit:number,chars:number,archiveRemaining:(topic:T)=>number,now:Date,policy?:SemanticDateCapacity):R[]{
 const out:R[]=[],seen=new Set<string>(),publisher=new Map<string,number>(),archives=new Map<T,number>();
 let olderUsed=0;
 for(const fresh of [true,false]){
  const groups=topics.map(t=>rows.filter(r=>r.topic===t&&+r.publishedAt<=+now&&(+now-+r.publishedAt<=DAY)===fresh)
    .sort((a,b)=>+b.publishedAt-+a.publishedAt||a.urlHash.localeCompare(b.urlHash)||a.sourceKey.localeCompare(b.sourceKey)));
  while(out.length<limit&&groups.some(g=>g.length)){
   for(const g of groups)while(g.length&&out.length<limit){
    const r=g.shift()!,key=r.data.source.toLowerCase(),archive=r.kind==='evergreen'&&!fresh;
    const left=archives.get(r.topic)??Math.max(0,Math.min(4,archiveRemaining(r.topic)));
    if(seen.has(r.urlHash)||(publisher.get(key)??0)>=3||archive&&left<=0||r.estimatedChars>chars)continue;
    if(!fresh&&policy&&(olderUsed>=policy.olderCapacity||policy.pendingFree-out.length<=SEMANTIC_FRESH_PENDING_RESERVE||
      chars-r.estimatedChars<SEMANTIC_FRESH_CHAR_HEADROOM))continue;
    seen.add(r.urlHash);publisher.set(key,(publisher.get(key)??0)+1);
    if(archive)archives.set(r.topic,left-1);
    if(!fresh)olderUsed++;
    chars-=r.estimatedChars;out.push(r);break;
   }
  }
 }
 return out;
}
