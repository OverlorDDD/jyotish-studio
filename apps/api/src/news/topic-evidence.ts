/** Narrow publisher/path/title evidence, not source-name-only classification.
 * A directory, personal profile or generic NASA title never qualifies solely
 * because it appears in an astronomy feed. No network and no date changes. */
export function astronomyTitleEvidence(c:{url:string;title:string;hint?:string;curatedSource?:boolean}):boolean{
 if(c.curatedSource!==true||c.hint!=='astronomy')return false;
 let u:URL;try{u=new URL(c.url);}catch{return false;}
 if(u.protocol!=='https:'||u.username||u.password||u.port)return false;
 const h=u.hostname.toLowerCase().replace(/^www\./,''),path=u.pathname,t=c.title;
 if(h==='earthsky.org'&&/^\/astronomy-essentials\//.test(path))
  return /\b(?:geminids|perseids|leonids|orionids|quadrantids|ursids|lyrids|eta aquariids|phaethon)\b/i.test(t);
 if(h==='nasa.gov'&&/^\/blogs\/missions\//.test(path))
  return /\bArtemis\b/i.test(t)&&/\b(?:NASA|mission|spacecraft|lunar|launch|rocket)\b/i.test(t);
 if(h==='science.nasa.gov'&&/^\/image-article\/apod-/.test(path))
  return /^APOD\s*:/i.test(t);
 return false;
}
