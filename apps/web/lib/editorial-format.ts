/** Deliberately small, safe Markdown subset. Raw HTML is always plain text. */
export type InlinePart={kind:'text'|'bold'|'italic';text:string}|{kind:'link';text:string;href:string};
export type Block={kind:'paragraph'|'h2'|'h3'|'quote';text:string}|{kind:'ul'|'ol';items:string[]};
export function safeEditorialHref(value:string):string|null{
 if(!value||/[\u0000-\u0020\u007f\\]/.test(value)||value.length>2048)return null;
 if(value.startsWith('/')&&!value.startsWith('//'))return value;
 if(value.startsWith('#')&&value.length>1)return value;
 try{
  const u=new URL(value);
  return ['https:','http:'].includes(u.protocol)&&u.hostname&&!u.username&&!u.password?u.href:null;
 }catch{return null;}
}
function trimUrl(raw:string){
 let url=raw.replace(/[.,;:!?'"’”]+$/,'');
 while(url.endsWith(')')&&(url.match(/\)/g)?.length??0)>(url.match(/\(/g)?.length??0))url=url.slice(0,-1);
 while(url.endsWith(']'))url=url.slice(0,-1);
 return url;
}
export function editorialInline(text:string):InlinePart[]{
 const result:InlinePart[]=[];
 // Match only single-line, bounded named links; preserve unsafe syntax verbatim.
 const pattern=/\[([^\]\n]{1,300})\]\(([^\s<>()]{1,2048})\)|https?:\/\/[^\s<>]{1,2048}|\*\*([^*\n]{1,1000})\*\*|\*([^*\n]{1,1000})\*/gu;
 let end=0;
 for(const match of text.matchAll(pattern)){
  const index=match.index??0;
  if(index>end)result.push({kind:'text',text:text.slice(end,index)});
  const raw=match[0];
  if(match[1]!==undefined){
   const href=safeEditorialHref(match[2]);
   result.push(href?{kind:'link',text:match[1],href}:{kind:'text',text:raw});
  }else if(raw.startsWith('http')){
   const url=trimUrl(raw),href=safeEditorialHref(url);
   result.push(href?{kind:'link',href,text:url}:{kind:'text',text:url});
   if(raw.length>url.length)result.push({kind:'text',text:raw.slice(url.length)});
  }else if(match[3]!==undefined)result.push({kind:'bold',text:match[3]});
  else result.push({kind:'italic',text:match[4]});
  end=index+raw.length;
 }
 if(end<text.length)result.push({kind:'text',text:text.slice(end)});
 return result;
}
export function editorialBlocks(body:string):Block[]{
 const blocks:Block[]=[];
 let paragraph:string[]=[];
 let list:{kind:'ul'|'ol';items:string[]}|null=null;
 const flush=()=>{if(paragraph.length)blocks.push({kind:'paragraph',text:paragraph.join('\n')});paragraph=[];if(list)blocks.push(list);list=null;};
 for(const raw of body.replace(/\r\n?/g,'\n').split('\n')){
  const line=raw.trim();
  if(!line){flush();continue;}
  const heading=/^(#{2,3})\s+(.+)$/.exec(line);
  const bullet=/^(?:([-+*])\s+|([0-9]{1,6})\.\s+)(.+)$/.exec(line);
  if(heading){flush();blocks.push({kind:heading[1]==='##'?'h2':'h3',text:heading[2]});}
  else if(line.startsWith('> ')){flush();blocks.push({kind:'quote',text:line.slice(2)});}
  else if(bullet){
   const kind=bullet[1]?'ul':'ol';
   if(!list||list.kind!==kind){flush();list={kind,items:[]};}
   list.items.push(bullet[3]);
  }else{
   if(list)flush();
   paragraph.push(line);
  }
 }
 flush();return blocks;
}
