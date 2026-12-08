/** Optional SCD 2.1 read contract. Ingestion owns the underlying definitions and publication lifecycle. */
export const NEWS_TOPICS=[['jyotish','Джйотіш','Jyotish'],['astrology','Астрологія','Astrology'],['tarot','Таро','Tarot'],['yoga','Йога','Yoga'],['meditation','Медитація','Meditation'],['vedic','Ведична культура','Vedic culture'],['self-development','Саморозвиток','Self-development'],['astronomy','Астрономія','Astronomy']] as const;
type Topic=typeof NEWS_TOPICS[number][0];
const keys=['freshToday','freshTodayBothKyiv','fresh24h','freshBoth24h','evergreen24h','original24h','activeSources','activePublishers','translated24h','available24h','medianDelayMinutes','translationBudgetUsed','translationBudgetLimit'] as const;
const categoryKeys=['freshUk','freshEn','freshBoth','freshTodayBothKyiv','evergreen','addedBoth24h','activeSources','pendingTranslation'] as const;
type Category=Record<typeof categoryKeys[number],number|null>;
type Snapshot=Record<typeof keys[number],number|null>&{categories:Partial<Record<Topic,Category>>};
const obj=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
export function readScdMetrics(input:unknown):Snapshot|null{
 const x=obj(input);if(!x||x.version!==1||x.window!=='rolling24h'||typeof x.generatedAt!=='string'||!Number.isFinite(Date.parse(x.generatedAt)))return null;
 const categories:Snapshot['categories']={},rows=obj(x.categories);
 for(const [topic] of NEWS_TOPICS){const row=obj(rows?.[topic]);if(!row)continue;const v=Object.fromEntries(categoryKeys.map(k=>[k,num(row[k])])) as Category;if(v.freshBoth!=null&&((v.freshUk!=null&&v.freshBoth>v.freshUk)||(v.freshEn!=null&&v.freshBoth>v.freshEn)))v.freshBoth=null;categories[topic]=v;}
 return {...Object.fromEntries(keys.map(k=>[k,num(x[k])])) as Record<typeof keys[number],number|null>,categories};
}

export function newsPrioritySignals(scd:Snapshot|null,search:{totals?:{impressions:number;clicks:number;ctr:number|null;position:number|null}|null;previous?:{impressions:number;clicks:number}|null}|null|undefined,health?:string){
 const signals:{code:string;topic?:Topic;observed?:number;target?:number}[]=[];
 if(health&&['disabled','never_scanned','scan_stale','degraded'].includes(health))signals.push({code:'scan_health'});
 if(!scd)signals.push({code:'scd_unavailable'});
 else{
  if(scd.translationBudgetLimit!=null&&scd.translationBudgetLimit>0&&scd.translationBudgetUsed!=null&&scd.translationBudgetUsed>=scd.translationBudgetLimit)signals.push({code:'translation_limit'});
  const deficits=NEWS_TOPICS.flatMap(([topic])=>{const v=scd.categories[topic]?.freshBoth;return v!=null&&v<5?[{code:'fresh_gap',topic,observed:v,target:5}]:[];}).sort((a,b)=>a.observed-b.observed);
  signals.push(...deficits.slice(0,2));
 }
 const current=search?.totals,previous=search?.previous;
 if(current&&previous&&previous.impressions>=100&&current.impressions<previous.impressions*.7)signals.push({code:'search_decline',observed:current.impressions,target:previous.impressions});
 if(current&&current.impressions>=100&&current.ctr!=null&&current.ctr<.02&&current.position!=null&&current.position>=4&&current.position<=20)signals.push({code:'search_ctr',observed:current.clicks,target:current.impressions});
 return signals.slice(0,4);
}
