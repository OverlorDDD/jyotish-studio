/** Accurate, visible-content-only article metadata. The author is named only when the page names one. No made-up author, date,
 * image or FAQ rich-result claims. This is ordinary structured data, not an
 * algorithm for forcing AI recommendations.
 */
import {publicIndexingEnabled,publicSiteOrigin} from './site-indexing';
export function articleStructuredData(input:{
 locale:'uk'|'en';path:string;title:string;description:string;publishedAt?:string;modifiedAt?:string;image?:string;author?:string
}):string|null{
 const origin=publicSiteOrigin();
 if(!publicIndexingEnabled()||!origin||!input.path.startsWith('/'+input.locale+'/'))return null;
 const json:Record<string,unknown>={
  '@context':'https://schema.org','@type':'Article',
  headline:input.title,description:input.description,
  url:origin+input.path,inLanguage:input.locale,
  author:input.author?{'@type':'Person',name:input.author}:{'@type':'Organization',name:'Galaxiora',url:origin},
  publisher:{'@type':'Organization',name:'Galaxiora',url:origin}
 };
 if(input.publishedAt&&!Number.isNaN(Date.parse(input.publishedAt)))
  json.datePublished=new Date(input.publishedAt).toISOString();
 if(input.modifiedAt&&!Number.isNaN(Date.parse(input.modifiedAt)))json.dateModified=new Date(input.modifiedAt).toISOString();
 if(input.image&&/^\/api\/v1\/content\/media\/[a-f0-9]{64}$/.test(input.image))json.image=[origin+input.image];
 return JSON.stringify(json).replace(/</g,'\\u003c');
}
