import type {NewsTopic,NewsReference} from './news-public';
const topics:readonly NewsTopic[]=['jyotish','astrology','tarot','yoga','meditation','vedic','self-development','astronomy'];
/** Display selection only; no engagement stats or fabricated publication dates. */
export function selectVideoPicks(pool:readonly NewsReference[],topic:NewsTopic|undefined,day:string){
 const parsed=Date.parse(day+'T00:00:00Z'),offset=Number.isFinite(parsed)?Math.floor(parsed/86400000):0;
 const rotate=<T,>(xs:T[])=>{if(!xs.length)return xs;const n=((offset%xs.length)+xs.length)%xs.length;return [...xs.slice(n),...xs.slice(0,n)];};
 const distinct=[...new Map(pool.filter(r=>r.format==='video'&&(!topic||r.topic===topic)).map(r=>[r.id,r])).values()];
 const order=topic?[topic]:rotate([...topics]);
 const buckets=order.map(t=>rotate(distinct.filter(r=>r.topic===t).sort((a,b)=>b.dateLabel.localeCompare(a.dateLabel)||a.id.localeCompare(b.id))));
 const out:NewsReference[]=[],seen=new Set<string>(),publishers=new Set<string>();
 const add=(r:NewsReference)=>{if(out.length>=8||seen.has(r.id))return;out.push(r);seen.add(r.id);publishers.add(r.publisher);};
 for(const b of buckets)if(b[0])add(b[0]);
 for(const b of buckets)for(const r of b)if(!publishers.has(r.publisher))add(r);
 for(const b of buckets)for(const r of b)add(r);
 return out;
}
