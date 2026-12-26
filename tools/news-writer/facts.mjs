/** Reads a chosen page the way a careful reader would: only if robots.txt allows it,
 * only the opening paragraphs, never stored. The text serves as a list of facts. */
const UA='GalaxioraNewsBot/1.0 (+https://galaxiora.com/en/methodology)',MAX=1_500_000;
export async function getText(url,{timeout=12000,accept='text/html',fetcher=fetch}={}){
 const r=await fetcher(url,{headers:{'User-Agent':UA,Accept:accept},redirect:'follow',signal:AbortSignal.timeout(timeout)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const body=await r.arrayBuffer();
 if(body.byteLength>MAX)throw Error('page too large');
 return new TextDecoder().decode(body);
}
/** Minimal robots.txt reading: our own group if present, otherwise `*`. Longest rule wins. */
export function allowed(robots,path){
 const groups=[];let current=null,open=false;
 for(const line of robots.split(/\r?\n/)){
  const m=/^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line);if(!m)continue;
  const key=m[1].toLowerCase(),value=m[2].trim();
  if(key==='user-agent'){if(!open){current={agents:[],rules:[]};groups.push(current);open=true;}current.agents.push(value.toLowerCase());}
  else if(current){open=false;if(value)current.rules.push({allow:key==='allow',value});}
 }
 const own=groups.filter(g=>g.agents.some(a=>a!=='*'&&a&&'galaxioranewsbot'.includes(a))),rules=(own.length?own:groups.filter(g=>g.agents.includes('*'))).flatMap(g=>g.rules);
 const hit=rules.filter(r=>new RegExp('^'+r.value.replace(/[.+?^{}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*').replace(/\\\$$|\$$/,'$')).test(path)).sort((a,b)=>b.value.length-a.value.length||Number(b.allow)-Number(a.allow))[0];
 return !hit||hit.allow;
}
const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:'’',nbsp:' ',rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”',ndash:'–',mdash:'—',hellip:'…',deg:'°'};
const decode=s=>s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(m,e)=>{try{return e[0]==='#'?String.fromCodePoint(e[1].toLowerCase()==='x'?parseInt(e.slice(2),16):+e.slice(1)).replace("'",'’'):entities[e.toLowerCase()]??m;}catch{return ' ';}});
export const plain=html=>decode(html.replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();
export function extract(html,limit=1800){
 const body=html.replace(/<(script|style|noscript|nav|header|footer|aside|form|figure|svg|iframe)\b[\s\S]*?<\/\1>/gi,' ');
 const meta=/<meta[^>]+(?:property|name)=["'](?:og:description|description)["'][^>]*content=["']([^"']{40,400})["']/i.exec(html)?.[1];
 const scope=/<article\b[\s\S]*?<\/article>/i.exec(body)?.[0]||body;
 const paragraphs=[...scope.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m=>plain(m[1])).filter(t=>t.length>60&&!/cookie|subscribe|newsletter|sign up|advertis|all rights reserved|affiliate/i.test(t));
 let out=meta?plain(meta):'';
 for(const p of paragraphs){if(out.length+p.length>limit)break;out+='\n'+p;}
 return out.trim();
}
const robotsCache=new Map();
export async function readSource(url,opts={}){
 const u=new URL(url);
 if(!robotsCache.has(u.origin))robotsCache.set(u.origin,await getText(u.origin+'/robots.txt',{...opts,accept:'text/plain',timeout:8000}).catch(e=>/HTTP 4(04|10)/.test(e.message)?'':'User-agent: *\nDisallow: /'));
 if(!allowed(robotsCache.get(u.origin),u.pathname+u.search))throw Error('robots.txt');
 const text=extract(await getText(url,opts));
 if(text.length<300)throw Error('too little text');
 return text;
}
