/** Consultation rules without framework, database or network. */
export type ConsultationsMode='off'|'requests'|'live';
/** off: no ordering. requests: clients leave a free request, nobody pays. live: clients pay on the site.
 * Without a ready shop live falls back to requests, so a half-configured server never asks for money. */
export function consultationsMode(env:Record<string,string|undefined>,shopReady:boolean):ConsultationsMode{
 const raw=env.CONSULTATIONS_MODE;return raw==='live'?(shopReady?'live':'requests'):raw==='requests'?'requests':'off';
}
export const PROBLEM_DAYS=3,ACCEPT_HOURS=24,DAY=86_400_000;
export type Birth={date:string;time:string|null;place:string};
export class ConsultationInputError extends Error{readonly code:string;constructor(code:string){super(code);this.code=code;}}
const fail=(code:string):never=>{throw new ConsultationInputError(code);};
export function plain(value:unknown,min:number,max:number,code:string){
 const s=typeof value==='string'?value.replace(/\r\n?/g,'\n').trim():'';
 if(s.length<min||s.length>max||/[\u0000-\u0008\u000b-\u001f]/.test(s))fail(code);return s;
}
function birth(value:unknown,now:Date):Birth{
 const v=(value&&typeof value==='object'?value:{}) as Record<string,unknown>,date=typeof v.date==='string'?v.date:'',d=new Date(date+'T00:00:00Z');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==date||d.getUTCFullYear()<1900||d>now)fail('birth');
 const time=v.time===null||v.time===''||v.time===undefined?null:v.time;
 if(time!==null&&(typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))fail('birth');
 return {date,time:time as string|null,place:plain(v.place,2,120,'birth')};
}
export function parseRequest(raw:unknown,now=new Date()){
 const v=(raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{}) as Record<string,unknown>;
 if(v.consent!==true||v.adult!==true)fail('consent');
 const kind=typeof v.kind==='string'?v.kind:'',people=[birth(v.birth,now)];if(kind==='compatibility')people.push(birth(v.second,now));
 return {kind,question:plain(v.question,20,2000,'question'),birth:people,locale:v.locale==='uk'?'uk' as const:'en' as const,currency:v.locale==='uk'?'UAH' as const:'USD' as const};
}
export const expertShare=(priceMinor:number,commissionPercent:number)=>priceMinor-Math.floor(priceMinor*commissionPercent/100);
const HOSTS=['youtube.com','youtu.be','drive.google.com','docs.google.com','dropbox.com','loom.com','vimeo.com'];
export function parseAnswer(raw:unknown){
 const v=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>,answerText=plain(v.answerText??'',0,20000,'answer'),link=typeof v.answerUrl==='string'?v.answerUrl.trim():'';
 let answerUrl:string|null=null;
 if(link){
  let u:URL;try{u=new URL(link);}catch{return fail('link');}
  // Known services only: a client should never meet an unknown address inside a paid answer.
  if(u.protocol!=='https:'||u.username||u.port||link.length>500||!HOSTS.some(h=>u.hostname===h||u.hostname.endsWith('.'+h)))fail('link');
  answerUrl=u.href;
 }
 if(!answerUrl&&answerText.length<200)fail('answer');
 return {answerText:answerText||null,answerUrl};
}
type Timing={status:string;startedAt:Date|null;dueAt:Date|null};
/** The client may take the money back alone only when the expert is late. */
export function clientMayCancel(c:Timing,now=new Date()):boolean{
 if(c.status==='REQUESTED')return true;
 if(c.status==='PAID')return !!c.startedAt&&now.getTime()-c.startedAt.getTime()>ACCEPT_HOURS*3_600_000;
 return c.status==='ACCEPTED'&&!!c.dueAt&&now>c.dueAt;
}
