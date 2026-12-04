/** Operator evidence: scan activity is not the same cohort as visible publication.
 * Counts reflect persisted scan outcomes, not unique published articles. */
const DAY=86400000;
type Scan={sourceKey:string;createdAt:Date;candidates:number;accepted:number;duplicates:number;rejected:number;errors:number;status:string;rejectionReasons:unknown};
export function summarizeScanEvidence(scans:readonly Scan[],now:Date,limited=false){
 return [1,7,30].map(days=>{
  const since=now.getTime()-days*DAY;
  const sources=new Map<string,{key:string;scans:number;candidates:number;accepted:number;duplicates:number;rejected:number;errors:number;reasons:Record<string,number>;lastScanAt:Date;lastAcceptedAt:Date|null}>();
  for(const s of scans){
   if(s.createdAt.getTime()<since||s.createdAt>now)continue;
   let row=sources.get(s.sourceKey);
   if(!row){row={key:s.sourceKey,scans:0,candidates:0,accepted:0,duplicates:0,rejected:0,errors:0,reasons:Object.create(null),lastScanAt:s.createdAt,lastAcceptedAt:null};sources.set(s.sourceKey,row);}
   row.scans++;row.candidates+=s.candidates;row.accepted+=s.accepted;row.duplicates+=s.duplicates;row.rejected+=s.rejected;row.errors+=s.errors;
   if(s.createdAt>row.lastScanAt)row.lastScanAt=s.createdAt;
   if(s.accepted>0&&(!row.lastAcceptedAt||s.createdAt>row.lastAcceptedAt))row.lastAcceptedAt=s.createdAt;
   if(s.rejectionReasons&&typeof s.rejectionReasons==='object'&&!Array.isArray(s.rejectionReasons))for(const [k,v] of Object.entries(s.rejectionReasons)){
    if(typeof v==='number'&&Number.isSafeInteger(v)&&v>=0)row.reasons[k]=(row.reasons[k]||0)+v;
   }
  }
  return {days,limited,sources:[...sources.values()].sort((a,b)=>a.key.localeCompare(b.key))};
 });
}
