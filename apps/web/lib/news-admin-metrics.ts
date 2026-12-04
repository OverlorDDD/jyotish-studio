/** Optional SCD 2.1 read contract. Ingestion owns the underlying definitions and publication lifecycle. */
export const NEWS_TOPICS=[['jyotish','Джйотіш','Jyotish'],['astrology','Астрологія','Astrology'],['tarot','Таро','Tarot'],['yoga','Йога','Yoga'],['meditation','Медитація','Meditation'],['vedic','Ведична культура','Vedic culture'],['self-development','Саморозвиток','Self-development'],['astronomy','Астрономія','Astronomy']] as const;
type Topic=typeof NEWS_TOPICS[number][0];
const keys=['freshToday','fresh24h','evergreen24h','original24h','activeSources','activePublishers','translated24h','available24h','medianDelayMinutes','translationBudgetUsed','translationBudgetLimit'] as const;
const categoryKeys=['freshUk','freshEn','freshBoth','evergreen','activeSources','pendingTranslation'] as const;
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
