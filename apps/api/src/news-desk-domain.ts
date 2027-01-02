/** News on the site: one list made of the texts written here and the articles of the news-data branch.
 * Pure rules: no database, no network. The owner's decision always stands above the branch. */
export type Lang='uk'|'en';
export const LANGS=['uk','en'] as const;
export const DESK_TOPICS=['astrology','jyotish','astronomy','tarot','yoga','meditation','vedic','self-development'] as const;
export type DeskText={title:string;lead:string;body:string};
export type DeskSource={title:string;url:string;publisher:string};
export type DeskDocument={topic:string;texts:Partial<Record<Lang,DeskText>>;sources:DeskSource[];cover?:string;ai:boolean};
export type DeskStatus='DRAFT'|'REVIEW'|'LIVE'|'HIDDEN';
type Head={title:string;lead:string};
type Section={heading:string;paragraphs:string[]};
export type BranchRow={id:string;kind:string;topic:string;rubric:{uk:string;en:string}|null;publishedAt:string;status:string;indexable:boolean;key?:string;uk:Head;en:Head};
export type BranchArticle=Omit<BranchRow,'uk'|'en'>&{uk:Head&{sections:Section[]};en:Head&{sections:Section[]};sources:DeskSource[];links:unknown[]};
export type DeskRow={id:string;origin:string;status:string|null;publishAt:Date|null;indexable:boolean|null;telegram:boolean|null;document:unknown;base:unknown;address:unknown;revision:number;creatorId:string;updatedAt:Date};
export class DeskError extends Error{
 readonly code:'validation'|'permission'|'conflict'|'missing';
 constructor(code:'validation'|'permission'|'conflict'|'missing',message:string){super(message);this.code=code;}
}
const fail=(message:string):never=>{throw new DeskError('validation',message);};
const LIMIT={title:130,lead:400,body:30000};
const clean=(v:unknown,label:string,max:number)=>{
 if(v===undefined||v===null)return '';
 if(typeof v!=='string')return fail(label+' must be text');
 const t=v.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim();
 return t.length>max?fail(label+' is longer than '+max):t;
};
/** Drafts need a title only; `complete` is asked before a text goes out. */
export function validateDocument(input:unknown):DeskDocument{
 if(!input||typeof input!=='object'||Array.isArray(input))fail('Invalid document');
 const d=input as Record<string,unknown>,src=(d.texts&&typeof d.texts==='object'&&!Array.isArray(d.texts)?d.texts:{}) as Record<string,unknown>;
 if(Object.keys(d).some(k=>!['topic','texts','sources','cover','ai'].includes(k)))fail('Unknown field');
 if(!(DESK_TOPICS as readonly unknown[]).includes(d.topic))fail('Invalid topic');
 const texts:DeskDocument['texts']={};
 for(const l of LANGS){
  const t=src[l] as Record<string,unknown>|undefined;if(!t)continue;
  const text={title:clean(t.title,'title',LIMIT.title).replace(/\n+/g,' '),lead:clean(t.lead,'lead',LIMIT.lead).replace(/\n+/g,' '),body:clean(t.body,'body',LIMIT.body)};
  if(!text.title)fail('title is required');
  texts[l]=text;
 }
 if(!Object.keys(texts).length)fail('title is required');
 if(d.sources!==undefined&&!Array.isArray(d.sources))fail('Invalid sources');
 const sources=((d.sources||[]) as Record<string,unknown>[]).map(s=>{
  const title=clean(s?.title,'source title',260),url=clean(s?.url,'source url',900);let host='';
  try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)throw Error();host=u.hostname.replace(/^www\./,'');}catch{fail('source url must start with https://');}
  return {title:title||host,url,publisher:clean(s?.publisher,'publisher',120)||host};
 });
 if(sources.length>8)fail('No more than 8 sources');
 if(d.cover!==undefined&&!(typeof d.cover==='string'&&/^[a-f0-9]{64}$/.test(d.cover)))fail('Invalid cover');
 return {topic:String(d.topic),texts,sources,...(d.cover?{cover:String(d.cover)}:{}),ai:d.ai===true};
}
export function complete(doc:DeskDocument){
 for(const l of LANGS){const t=doc.texts[l];if(t&&(!t.lead||!t.body))fail('lead and body are required ('+l+')');}
 return doc;
}
/** The branch keeps headings and paragraphs apart; the editor works with one text. */
export const bodyOf=(sections:Section[])=>sections.map(s=>'## '+s.heading+'\n\n'+s.paragraphs.join('\n\n')).join('\n\n');
const plain=(s:string)=>s.replace(/\[([^\]\n]+)\]\([^)\s]+\)/g,'$1').replace(/(\*\*|\*)([^*\n]+)\1/g,'$2').replace(/^(?:[-*>]|\d+\.)\s+/gm,'').trim();
/** Plain headings and paragraphs for readers of the API that do not draw formatting, such as Telegram. */
export function sectionsOf(body:string,title:string):Section[]{
 const out:Section[]=[];
 for(const block of body.split(/\n{2,}/)){
  const lines=block.split('\n'),head=/^#{2,3}\s+(.+)$/.exec(lines[0]);
  if(head){out.push({heading:plain(head[1]).slice(0,140),paragraphs:[]});lines.shift();}
  const text=plain(lines.join('\n'));if(!text)continue;
  if(!out.length)out.push({heading:title.slice(0,140),paragraphs:[]});
  const last=out[out.length-1];if(last.paragraphs.length<8)last.paragraphs.push(text.slice(0,1600));
 }
 return out.slice(0,8);
}
export const documentOf=(a:BranchArticle):DeskDocument=>({topic:a.topic,ai:true,sources:a.sources.map(({title,url,publisher})=>({title,url,publisher})),
 texts:{uk:{title:a.uk.title,lead:a.uk.lead,body:bodyOf(a.uk.sections)},en:{title:a.en.title,lead:a.en.lead,body:bodyOf(a.en.sections)}}});

const HOUR=3600_000,BRANCH:Record<string,DeskStatus>={live:'LIVE',preview:'DRAFT',hidden:'HIDDEN'};
export type Effective={id:string;origin:'site'|'branch';status:DeskStatus;openAt:number;shownAt:string|null;visible:boolean;tab:'site'|'planned'|'drafts'|'off';
 indexable:boolean;telegram:boolean;edited:boolean;ai:boolean;topic:string;languages:Lang[];texts:Partial<Record<Lang,Head>>;cover?:string;address:Partial<Record<Lang,string>>;
 kind:string;rubric:BranchRow['rubric'];key?:string;revision:number;creatorId?:string;robot:boolean};
/** One story as it is now. `branch` is today's row of the branch; without it the copy kept with the decision is used. */
export function effective(branch:BranchRow|undefined,row:DeskRow|undefined,now:number):Effective|null{
 const origin=branch||(row?.base as BranchRow|null|undefined)||undefined,doc=row?.document as DeskDocument|null|undefined;
 if(!origin&&!doc)return null;
 const status=(row?.status as DeskStatus|null)||(origin?BRANCH[origin.status]:undefined)||'DRAFT';
 // The site has always opened branch articles one hour before the time written in them; a date set here is exact.
 const openAt=row?.publishAt?row.publishAt.getTime():origin?Date.parse(origin.publishedAt)-HOUR:0;
 const dated=!!row?.publishAt||!!origin,visible=status==='LIVE'&&dated&&openAt<=now;
 const texts:Partial<Record<Lang,Head>>=doc?Object.fromEntries(LANGS.filter(l=>doc.texts[l]).map(l=>[l,{title:doc.texts[l]!.title,lead:doc.texts[l]!.lead}])):{uk:{title:origin!.uk.title,lead:origin!.uk.lead},en:{title:origin!.en.title,lead:origin!.en.lead}};
 return {id:row?.id||origin!.id,origin:origin?'branch':'site',status,openAt,shownAt:row?.publishAt?row.publishAt.toISOString():origin?.publishedAt||null,visible,
  tab:status==='HIDDEN'?'off':status==='LIVE'?(visible?'site':'planned'):'drafts',
  indexable:row?.indexable??origin?.indexable??false,telegram:row?.telegram??!!origin,edited:!!origin&&!!doc,ai:origin?true:!!doc?.ai,topic:doc?.topic||origin!.topic,
  languages:LANGS.filter(l=>texts[l]),texts,...(doc?.cover?{cover:doc.cover}:{}),address:(row?.address as Partial<Record<Lang,string>>|null)||{},
  kind:origin?.kind||'rubric',rubric:origin?.rubric||null,key:origin?origin.key:'site:'+row!.id,revision:row?.revision||0,creatorId:row?.creatorId,robot:!!origin&&!origin.key?.startsWith('approved:')};
}
/** A title for each language; the missing one borrows the other, `languages` tells which are real. */
const filled=<T>(t:Partial<Record<Lang,T>>)=>({uk:(t.uk||t.en) as T,en:(t.en||t.uk) as T});
/** What a reader's page may know. A story that is not open gives its code only. */
export function publicRow(e:Effective){
 if(!e.visible)return {id:e.id,show:false as const};
 const {uk,en}=filled(e.texts);
 return {id:e.id,show:true as const,telegram:e.telegram,row:{id:e.id,kind:e.kind,topic:e.topic,rubric:e.rubric,publishedAt:e.shownAt!,status:'live',indexable:e.indexable,...(e.key?{key:e.key}:{}),
  uk,en,languages:e.languages,address:filled({...Object.fromEntries(e.languages.map(l=>[l,e.texts[l]!.title])),...e.address}),ai:e.ai,...(e.cover?{cover:e.cover}:{})}};
}
export function publicArticle(e:Effective,doc:DeskDocument,links:unknown[]){
 const head=publicRow(e);if(!head.show)return null;
 const t=filled(doc.texts),text=(l:Lang)=>({...t[l],sections:sectionsOf(t[l].body,t[l].title)});
 return {...head.row,uk:text('uk'),en:text('en'),sources:doc.sources,links};
}
/** Once a story has been open its address is fixed, whatever happens to the title. */
export function freezeAddress(old:unknown,doc:DeskDocument,branch?:{uk:Head;en:Head}){
 const a={...(old as Partial<Record<Lang,string>>|null||{})};
 for(const l of LANGS){if(a[l])continue;const title=branch?.[l].title||doc.texts[l]?.title;if(title)a[l]=title;}
 return a;
}

export type DeskRole='ADMIN'|'EDITOR';
export const DESK_ACTIONS=['submit','return','publish','schedule','hide','restore','google-on','google-off','telegram-on','telegram-off','original'] as const;
export type DeskAction=typeof DESK_ACTIONS[number];
/** An editor writes and sends; going online, dates, Google and Telegram belong to the administrator. */
export function may(role:DeskRole,actor:string,e:Pick<Effective,'origin'|'status'|'creatorId'>,action:DeskAction|'read'|'edit'){
 if(role==='ADMIN')return;
 if(e.origin!=='site'||e.creatorId!==actor)throw new DeskError('missing','No such story');
 if(action==='read')return;
 if(!['edit','submit'].includes(action)||e.status!=='DRAFT')throw new DeskError('permission','Only the administrator may do this');
}
/** The change an action makes, or an error in words the editor can show. */
export function decide(action:DeskAction,e:Effective,now:number,at?:string):{status?:DeskStatus;publishAt?:Date;indexable?:boolean;telegram?:boolean;original?:true}{
 const only=(ok:boolean)=>{if(!ok)throw new DeskError('conflict','The story has another status now');};
 switch(action){
  case 'submit':only(e.status==='DRAFT');return {status:'REVIEW'};
  case 'return':only(e.status==='REVIEW');return {status:'DRAFT'};
  case 'publish':only(!e.visible);return {status:'LIVE',publishAt:new Date(now)};
  case 'schedule':{
   only(!e.visible);const t=Date.parse(at||'');
   if(!Number.isFinite(t)||t<now+60_000)return fail('Choose a time in the future');
   if(t>now+366*86400_000)return fail('Choose a date within a year');
   return {status:'LIVE',publishAt:new Date(t)};
  }
  case 'hide':only(e.status==='LIVE');return {status:'HIDDEN'};
  // A text that has never had a date goes back to the drafts.
  case 'restore':only(e.status==='HIDDEN');return {status:e.shownAt?'LIVE':'DRAFT'};
  case 'google-on':return {indexable:true};
  case 'google-off':return {indexable:false};
  case 'telegram-on':return {telegram:true};
  case 'telegram-off':return {telegram:false};
  case 'original':only(e.origin==='branch');return {original:true};
 }
 return fail('Unknown action');
}
export const DESK_DAILY_DRAFTS=30;
