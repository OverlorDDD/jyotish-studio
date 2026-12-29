import {readApiJson} from './api-response';
export type Birth={date:string;time:string|null;place:string};
export type Consultation={id:string;createdAt:string;kind:string;status:string;currency:string;priceMinor:number;free:boolean;days:number;question:string;birth:Birth[];startedAt:string|null;dueAt:string|null;deliveredAt:string|null;answerText:string|null;answerUrl:string|null;problemNote:string|null};
export const PARTNER_KEY='gx-partner-code';
export async function post(path:string,payload:unknown={}):Promise<Record<string,unknown>>{
 const r=await fetch('/api/v1/'+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 if(!r.ok)throw new Error((await r.json().catch(()=>null) as {message?:string}|null)?.message||'error');
 return await r.json() as Record<string,unknown>;
}
export const get=<T>(path:string,signal?:AbortSignal)=>fetch('/api/v1/'+path,{credentials:'same-origin',cache:'no-store',signal}).then(r=>readApiJson<T>(r));
export const day=(v:string|null,uk:boolean)=>v?new Date(v).toLocaleDateString(uk?'uk-UA':'en-US'):'';
export const birthText=(b:Birth,uk:boolean)=>b.date.split('-').reverse().join('.')+', '+(b.time||(uk?'час невідомий':'time unknown'))+', '+b.place;
export function savedPartner(){try{return sessionStorage.getItem(PARTNER_KEY)||undefined;}catch{return undefined;}}
