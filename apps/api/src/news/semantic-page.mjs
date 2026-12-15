/** Bounded private article evidence, not a scraper/publication license.
 * Only caller-approved exact source hosts, robots-aware existing safe reader.
 * No raw paragraph, HTML, or author metadata is persisted or logged here. */
const decode=s=>String(s).replace(/&(?:amp|quot|apos|#39|lt|gt|nbsp);/gi,m=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&#39;':"'",'&lt;':'<','&gt;':'>','&nbsp;':' '})[m.toLowerCase()]||m).replace(/&#(\d+);/g,(_,n)=>+n>31&&+n<=0x10ffff?String.fromCodePoint(+n):'');
const plain=s=>decode(s.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
const attr=(tag,name)=>{const m=tag.match(new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'));return decode(m?.[1]??m?.[2]??m?.[3]??'');};
function instant(value){return typeof value==='string'&&/T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():null;}
function canonical(raw){try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^(?:fbclid|gclid)$/i.test(k))u.searchParams.delete(k);return u.href;}catch{return null;}}
export function parseArticleEvidence(html,url){
 if(typeof html!=='string'||html.length>500000||/<!ENTITY/i.test(html))return null;
 const requested=canonical(url);if(!requested)return null;
 const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1]??'';
 const canon=[...head.matchAll(/<link\b[^>]*>/gi)].map(x=>x[0]).filter(x=>attr(x,'rel').toLowerCase()==='canonical');
 if(canon.length!==1)return null;
 try{if(canonical(new URL(attr(canon[0],'href'),requested).href)!==requested)return null;}catch{return null;}
 const dates=new Set(),modified=new Set(),labels=[];
 for(const [tag] of head.matchAll(/<meta\b[^>]*>/gi)){
  const key=(attr(tag,'property')||attr(tag,'name')).toLowerCase(),value=attr(tag,'content');
  if(key==='article:published_time'&&instant(value))dates.add(instant(value));
  if(key==='article:modified_time'&&instant(value))modified.add(instant(value));
  if(key==='article:section'&&value)labels.push(plain(value).slice(0,100));
 }
 // JSON-LD Article metadata is accepted only for the canonical article.
 // Never parse or export articleBody; no guessed day-only instant.
 for(const [tag,json] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)){
  const opening=tag.slice(0,tag.indexOf('>')+1);
  if(attr(opening,'type').toLowerCase()!=='application/ld+json'||json.length>150000)continue;
  try{
   const root=JSON.parse(json),queue=Array.isArray(root)?root.slice(0,50):[root];
   for(let i=0;i<queue.length&&i<80;i++){
    const x=queue[i];if(!x||typeof x!=='object'||Array.isArray(x))continue;
    if(Array.isArray(x['@graph']))queue.push(...x['@graph'].slice(0,40));
    const types=Array.isArray(x['@type'])?x['@type']:[x['@type']];
    if(!types.some(t=>['Article','NewsArticle','BlogPosting','ScholarlyArticle'].includes(t)))continue;
    const refs=[x.url,x.mainEntityOfPage,typeof x.mainEntityOfPage==='object'?x.mainEntityOfPage?.['@id']:null,x['@id']];
    if(!refs.some(value=>typeof value==='string'&&canonical(value)===requested))continue;
    if(instant(x.datePublished))dates.add(instant(x.datePublished));
    if(instant(x.dateModified))modified.add(instant(x.dateModified));
    for(const label of (Array.isArray(x.articleSection)?x.articleSection:[x.articleSection]).slice(0,12))if(typeof label==='string'&&label.trim())labels.push(plain(label).slice(0,100));
   }
  }catch{}
 }
 const body=html.replace(/<!--[\s\S]*?-->/g,' ').replace(/<(script|style|nav|aside|footer|header|form|figure)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ');
 const articles=[...body.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article\s*>/gi)];
 if(articles.length>1)return null;
 let paragraph='';
 for(const m of (articles[0]?.[1]??'').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi)){
  const p=plain(m[1]);if(p.length<80||/^(?:subscribe|sign up|advertisement|sponsored|cookie|this (?:website|site) uses|all rights reserved|read more|by\s+[^.!?]{0,70}$)/i.test(p))continue;
  paragraph=p.slice(0,1200);break;
 }
 if(!paragraph&&!dates.size&&!modified.size&&!labels.length)return null;
 return {paragraph,publishedAt:dates.size===1?[...dates][0]:null,modifiedAt:modified.size===1?[...modified][0]:null,publicationConflict:dates.size>1,labels:[...new Set(labels)].slice(0,12)};
}
/** One HTML request (plus robots), no redirects beyond exact URL. Caller owns
 * source authorization, scheduling and rights check. Fail closed on any error. */
export async function readArticleEvidence(row,{allowedKeys,get,robots,sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 if(!allowedKeys.has(row.source_key)||row.shadow_evidence?.rights!=='allowed')return null;
 const url=canonical(row.url),feed=canonical(row.feed_url);if(!url||!feed)return null;
 const a=new URL(url),b=new URL(feed),host=u=>u.hostname.replace(/^www\./,'');
 if(host(a)!==host(b)&&!(row.source_key==='nasa-science'&&host(a)==='nasa.gov'&&host(b)==='science.nasa.gov'))return null;
 try{
  const deadlineMs=Date.now()+15000,r=await get(a.origin+'/robots.txt',{maxBytes:512000,accept:'text/plain',deadlineMs});
  if(![200,404,410].includes(r.status))return null;
  const rule=robots(r.status===200?r.body:'',a.pathname+a.search);if(!rule.allowed||rule.delayMs>3000||Date.now()+rule.delayMs>=deadlineMs)return null;
  if(rule.delayMs)await sleep(rule.delayMs);
  const page=await get(url,{maxBytes:500000,accept:'text/html, application/xhtml+xml',deadlineMs});
  if(page.status!==200||!/text\/html|application\/xhtml\+xml/i.test(String(page.headers['content-type']??'')))return null;
  return parseArticleEvidence(page.body,url);
 }catch{return null;}
}
