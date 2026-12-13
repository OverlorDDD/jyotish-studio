/** Transition policy for the SCD30-enabled worker. Existing source approvals,
 * retry deadlines and per-host limits remain authoritative. Never interpret
 * missing coverage as a successful fresh-content target. */
const HOUR=3600000;
export type SupplyFirstOptions={observedKeys:ReadonlySet<string>;coverageVerified?:boolean;archivePolicyReplayKeys?:ReadonlySet<string>};
export function firstObservationDue(key:string,deficit:number,ageMs:number,options?:SupplyFirstOptions){
 return Boolean(options&&deficit>0&&!options.observedKeys.has(key)&&ageMs>=HOUR);
}
/** Fresh deficits prioritize new work but do not block bounded evergreen supply. */
export function archivesAllowed(coverage:readonly {topic:string;deficit:number}[],options?:SupplyFirstOptions){
 if(!options)return true; // existing legacy contract until migration is complete
 if(options.coverageVerified===false)return false;
 const required=['jyotish','astrology','tarot','yoga','meditation','vedic','self-development','astronomy'];
 return required.every(topic=>{
  const rows=coverage.filter(row=>row.topic===topic);
  return rows.length===1&&Number.isFinite(rows[0].deficit)&&rows[0].deficit>=0;
 });
}
