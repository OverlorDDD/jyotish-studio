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
