/** Explicitly approved, same-host Google News sitemap adapter.
 * Generic sitemap lastmod, sitemap indexes, date-only publication dates and
 * ambiguous timezones are NOT confirmed rolling-24h news. No article fetch.
 * No publisher is enabled by this module. */
import {canonicalUrl,cleanDescription,type Candidate,type Topic} from './news-domain.ts';
const DAY=86400000;
type Source={url:string;name:string;hint:Topic};
export function parseNewsSitemap(xml:string,source:Source,now=Date.now()):Candidate[]{
 if(xml.length>1500000||/<!DOCTYPE|<!ENTITY/i.test(xml)||!/<urlset(?:\s|>)/i.test(xml)||
  !/<\/urlset\s*>/i.test(xml)||!/<urlset\b[^>]*\bxmlns:news=["']http:\/\/www\.google\.com\/schemas\/sitemap-news\/0\.9["']/i.test(xml))return [];
 const host=(url:string)=>new URL(url).hostname.toLowerCase().replace(/^www\./,'');
 const allowed=host(source.url),seen=new Set<string>(),items:Candidate[]=[];
 const field=(node:string,tag:string)=>cleanDescription(node.match(new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+tag+'>','i'))?.[1]||'');
 // Bounded documents and entry count; no sitemap-index recursion.
 for(const [,node] of [...xml.matchAll(/<url(?:\s[^>]*)?>([\s\S]*?)<\/url>/gi)].slice(0,1000)){
  const news=node.match(/<news:news(?:\s[^>]*)?>([\s\S]*?)<\/news:news>/i)?.[1];
  if(!news)continue;
  const url=canonicalUrl(field(node,'loc')),title=field(news,'news:title'),raw=field(news,'news:publication_date');
  if(!url||host(url)!==allowed||seen.has(url)||title.length<15||title.length>240)continue;
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(raw))continue;
  // Date.parse normalizes impossible days; validate civil components first.
  const [y,m,d]=raw.slice(0,10).split('-').map(Number);
  const civil=new Date(Date.UTC(y,m-1,d));
  if(civil.getUTCFullYear()!==y||civil.getUTCMonth()!==m-1||civil.getUTCDate()!==d||Number(raw.slice(11,13))>23||Number(raw.slice(14,16))>59)continue;
  const publishedAt=new Date(raw),age=now-publishedAt.getTime();
  if(!Number.isFinite(age)||age<0||age>2*DAY)continue;
  const language=field(news,'news:language');
  seen.add(url);items.push({url,title,source:source.name,language:/^[a-z]{2,3}$/i.test(language)?language.toLowerCase():'unknown',publishedAt,publishedAccuracy:'published'});
 }
 return items.sort((a,b)=>b.publishedAt.getTime()-a.publishedAt.getTime()||a.url.localeCompare(b.url)).slice(0,100);
}
