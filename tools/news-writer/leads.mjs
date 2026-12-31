/** Finds what is worth writing about. No AI: search, grouping and choice are plain code.
 * Titles and dates only; page text is read later and only for the chosen stories. */
import {plain} from './facts.mjs';
import {dull,repeats} from './topics.mjs';
export const TOPICS=['astrology','jyotish','astronomy','tarot','yoga','meditation','vedic','self-development'];
/** Not our subject, or a subject we never automate: health, politics, war, crime, deaths, money, promotion. */
const BLOCK=/\b(kill\w*|murder\w*|dead|dies|died|death|obituar\w*|war|attack\w*|terror\w*|missile\w*|election\w*|president|minister|parliament|trump|modi|putin|lawsuit|arrest\w*|police|court|rape|assault|scam|fraud|suicide|cancer|diabetes|disease|cure[sd]?|vaccine|covid|depression|anxiety|adhd|weight loss|stocks?|shares|crypto|bitcoin|casino|lottery|lucky numbers?|betting|coupon|deal of|discount|sale|sponsored|horoscope(s)? (for|today)|daily horoscope|weekly horoscope|horoscope today|celebrity|kardashian|sex\w*|nude)\b/i;
const STOP=new Set('the a an of to in on for and or with from at by is are was were be how why what when who this that your you our its it as new after over into about more than will can has have not all one two first best top'.split(' '));
/** «signals» and «signal» are one word when two headlines are compared. */
const stem=w=>w.length>4?w.replace(/ies$/,'y').replace(/(?<![su])s$/,''):w;
export const tokens=title=>new Set(title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g,' ').split(/[\s-]+/).filter(w=>w.length>2&&!STOP.has(w)).map(stem));
export function overlap(a,b){let n=0;for(const x of a)if(b.has(x))n++;return n/Math.max(1,Math.min(a.size,b.size));}
export const publisher=url=>new URL(url).hostname.replace(/^www\./,'').split('.').slice(-(/\.(co|com|org|net|gov|ac)\.[a-z]{2}$/.test(new URL(url).hostname)?3:2)).join('.');
export function cleanUrl(raw){
 try{const u=new URL(raw);if(u.protocol!=='https:'&&u.protocol!=='http:'||u.username||u.password||u.port||/^[\d.]+$|localhost|\.local$|\[/.test(u.hostname))return null;
  u.protocol='https:';u.hash='';for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid|gclid|ref$)/.test(k))u.searchParams.delete(k);return u.toString();}catch{return null;}
}
export function normalize(rows,topic,now){
 const out=[],seen=new Set();
 for(const r of rows){
  const url=cleanUrl(r.url),title=String(r.title||'').replace(/\s+([,.:;!?%’'])/g,'$1').replace(/\s+/g,' ').trim().slice(0,220),at=Date.parse(r.publishedAt);
  if(!url||seen.has(url)||title.length<20||!Number.isFinite(at)||now-at>72*3600e3||at-now>3600e3||BLOCK.test(title)||/[^\x00-\u024F\u2010-\u2027]/.test(title)||dull(title,topic))continue;
  seen.add(url);out.push({url,title,at,topic,publisher:publisher(url),words:tokens(title)});
 }
 return out;
}
/** Groups reports of the same event. A story needs two publishers that wrote it themselves:
 * near-identical titles are one agency text reprinted, so they count once. */
export function cluster(items){
 const groups=[];
 for(const item of [...items].sort((a,b)=>b.at-a.at)){
  const hit=groups.find(g=>g.items.some(x=>{let n=0;for(const w of x.words)if(item.words.has(w))n++;return n>=3&&overlap(x.words,item.words)>=.5;}));
  if(hit)hit.items.push(item);else groups.push({items:[item]});
 }
 return groups.map(g=>{
  const independent=[];
  for(const i of g.items)if(!independent.some(x=>x.publisher===i.publisher||overlap(x.words,i.words)>.9))independent.push(i);
  return {items:independent,size:g.items.length,at:g.items[0].at,title:independent[0].title};
 }).filter(g=>g.items.length>=2);
}
/** Freshest and most widely covered first; a subject already written about is skipped. */
/** Words most headlines of a group share: «supermoon» from thirty towns is one event, not thirty. */
export function theme(group){const n=new Map();for(const i of group.items)for(const w of i.words)n.set(w,(n.get(w)||0)+1);return [...n].filter(([,c])=>c>=Math.max(2,group.items.length*.6)).map(([w])=>w);}
export function pick(groups,recent,now){
 const known=recent.map(r=>({urls:new Set(r.urls),words:tokens(r.title)})),written=recent.map(r=>({at:r.at,text:r.title+' '+(r.lead||''),words:tokens(r.title+' '+(r.lead||''))}));
 return groups.filter(g=>{const core=theme(g);return !known.some(k=>core.length&&core.every(w=>k.words.has(w)));}).filter(g=>!known.some(k=>g.items.some(i=>k.urls.has(i.url))||overlap(k.words,tokens(g.title))>=.6))
  .filter(g=>!repeats(theme(g),g.items.map(i=>i.title),written,now))
  .map(g=>({...g,score:Math.log2(1+g.items.length)*2-(now-g.at)/864e5})).sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title));
}
/** Direct feeds, used when the world index is closed. A story still needs two publishers. */
export const FEEDS={astronomy:['https://www.nasa.gov/news-release/feed/','https://science.nasa.gov/feed/','https://www.jpl.nasa.gov/feeds/news/','https://www.esa.int/rssfeed/Our_Activities/Space_Science','https://www.eso.org/public/news/feed/','https://www.universetoday.com/rss.xml','https://earthsky.org/feed/','https://www.astronomy.com/feed/','https://phys.org/rss-feed/space-news/astronomy/']};
const SKY=/\b(planet\w*|exoplanet\w*|star|stars|galax\w*|comet\w*|asteroid\w*|meteor\w*|moon|lunar|eclipse\w*|mars|jupiter|saturn|venus|mercury|telescope\w*|webb|hubble|nebula\w*|supernova\w*|black holes?|solar|sun|aurora\w*|milky way|universe)\b/i;
export function feedRows(xml){
 const text=s=>plain(plain(String(s||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')));
 const tag=(b,n)=>text(new RegExp('<'+n+'\\b[^>]*>([\\s\\S]*?)</'+n+'>','i').exec(b)?.[1]);
 return [...xml.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)].slice(0,40).map(([b])=>({title:tag(b,'title'),url:tag(b,'link')||/<link\b[^>]*href=["']([^"']+)/i.exec(b)?.[1]||'',publishedAt:tag(b,'pubDate')||tag(b,'published')||tag(b,'updated')})).filter(r=>SKY.test(r.title)&&!/^APOD\b/.test(r.title));
}
export const siteRows=data=>(Array.isArray(data?.items)?data.items:[]).filter(i=>i.sourceKind!=='own'&&i.language==='en').map(i=>({url:i.url,title:i.title,publishedAt:i.publishedAt}));
