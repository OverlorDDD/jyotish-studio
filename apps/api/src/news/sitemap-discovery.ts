/** Generic sitemap is a discovery list, NOT publication/date authority.
 * No network in this module and no approval of any source. */
import {canonicalUrl,publisherDomain,cleanDescription} from '../news-domain.ts';
export function evergreenSitemapCandidates(xml:string,approvedSitemap:string,limit=100){
 if(!Number.isInteger(limit)||limit<0||limit>200)throw Error('invalid sitemap bound');
 if(xml.length>1500000||/<!DOCTYPE|<!ENTITY/i.test(xml)||!/<urlset(?:\s|>)/i.test(xml)||!/<\/urlset\s*>/i.test(xml))return [];
 const host=publisherDomain(approvedSitemap);if(!host)return [];
 const result=new Map<string,{url:string;lastModifiedHint:string|null;publishedAt:null}>();
 for(const [,node] of [...xml.matchAll(/<url(?:\s[^>]*)?>([\s\S]*?)<\/url>/gi)].slice(0,1000)){
  if(result.size>=limit)break;
  const loc=cleanDescription(node.match(/<loc>([\s\S]*?)<\/loc>/i)?.[1]||'');
  const url=canonicalUrl(loc);if(!url||publisherDomain(url)!==host||result.has(url))continue;
  const last=cleanDescription(node.match(/<lastmod>([\s\S]*?)<\/lastmod>/i)?.[1]||'');
  result.set(url,{url,lastModifiedHint:/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(last)?last.slice(0,40):null,publishedAt:null});
 }
 return [...result.values()];
}

/** Explicit offline qualification lead; not a runtime source approval. */
export const EVERGREEN_SITEMAP_LEADS=[{sourceKey:'biddy-tarot',url:'https://biddytarot.com/card-sitemap.xml'}] as const;
export type ArchivePageEvidence={url:string;title:string;publishedAt:string|null;categories:string[];publicationEvidence:'article:published_time'|'missing'|'invalid';lastModifiedHint:string|null};
/** Head-only metadata. Never use lastmod, dateModified, copyright or fetch time as publication date. */
export function archivePageEvidence(html:string,url:string,lastModifiedHint:string|null):ArchivePageEvidence|null{
 if(html.length>500000||/<!ENTITY/i.test(html))return null;
 const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1];if(!head)return null;
 const attr=(tag:string,key:string)=>new RegExp('(?:^|\\s)'+key+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i').exec(tag);
 const read=(tag:string,key:string)=>{const m=attr(tag,key);return m?.[1]||m?.[2]||m?.[3]||'';};
 const meta=new Map<string,string[]>();
 for(const [tag] of head.matchAll(/<meta\b[^>]*>/gi)){
  const key=(read(tag,'property')||read(tag,'name')).toLowerCase();const v=cleanDescription(read(tag,'content'));
  if(key&&v){const values=meta.get(key)??[];values.push(v);meta.set(key,values);}
 }
 const title=cleanDescription(meta.get('og:title')?.[0]||head.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1]||'').slice(0,300);
 if(title.length<5)return null;
 for(const [tag] of head.matchAll(/<link\b[^>]*>/gi)){
  if(read(tag,'rel').toLowerCase()!=='canonical')continue;
  try{if(canonicalUrl(new URL(read(tag,'href'),url).href)!==canonicalUrl(url))return null;}catch{return null;}
 }
 const dates=[...new Set(meta.get('article:published_time')??[])],raw=dates[0]??'';
 let publishedAt:string|null=null;let publicationEvidence:ArchivePageEvidence['publicationEvidence']=raw?'invalid':'missing';
 if(dates.length===1&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(raw)){
  const civil=new Date(raw.slice(0,10)+'T00:00:00Z'),d=new Date(raw);
  if(Number.isFinite(+civil)&&civil.toISOString().slice(0,10)===raw.slice(0,10)&&Number(raw.slice(11,13))<24&&Number(raw.slice(14,16))<60&&Number(raw.slice(17,19))<60&&Number.isFinite(+d)){publishedAt=d.toISOString();publicationEvidence='article:published_time';}
 }
 return {url,title,publishedAt,categories:[...new Set([...(meta.get('article:section')??[]),...(meta.get('article:tag')??[])])].map(x=>x.slice(0,100)).slice(0,12),publicationEvidence,lastModifiedHint};
}

/** Independently published library index, not a guessed sitemap URL.
 * Only same-host single-card paths; no navigation, assets or arbitrary crawl. */
export const BIDDY_LIBRARY_INDEX='https://biddytarot.com/tarot-card-meanings/';
export function cardLibraryIndexCandidates(html:string,indexUrl:string,limit=100){
 if(!Number.isInteger(limit)||limit<0||limit>100)throw Error('invalid library bound');
 if(indexUrl!==BIDDY_LIBRARY_INDEX||html.length>500000||/<!ENTITY/i.test(html))return [];
 const rows=new Map<string,{url:string;lastModifiedHint:null;publishedAt:null}>();
 for(const [tag] of html.matchAll(/<a\b[^>]*>/gi)){
  if(rows.size>=limit)break;
  const m=tag.match(/(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);if(!m)continue;
  try{
   const u=new URL(m[1]||m[2]||m[3],indexUrl),url=canonicalUrl(u.href);
   if(!url||publisherDomain(url)!==publisherDomain(indexUrl)||u.search||u.hash)continue;
   if(!/^\/tarot-card-meanings\/(?:major-arcana\/[a-z0-9-]+|minor-arcana\/suit-of-(?:cups|swords|wands|pentacles)\/[a-z0-9-]+)\/?$/i.test(u.pathname))continue;
   rows.set(url,{url,lastModifiedHint:null,publishedAt:null});
  }catch{}
 }
 return [...rows.values()];
}
