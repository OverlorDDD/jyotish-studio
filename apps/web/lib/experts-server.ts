import 'server-only';
import {cookies} from 'next/headers';
import type {PublicExpert} from './experts';
async function read<T>(path:string):Promise<T|null>{
 try{
  const session=(await cookies()).get('jyotish_session')?.value;
  const r=await fetch((process.env.INTERNAL_API_ORIGIN||'http://127.0.0.1:4000')+'/api/v1/experts'+path,{cache:'no-store',signal:AbortSignal.timeout(3000),headers:session?{Cookie:'jyotish_session='+session}:{}});
  return r.ok?await r.json() as T:null;
 }catch{return null;}
}
export const readExperts=()=>read<{mode:'preview'|'live';experts:PublicExpert[]}>('');
export const readExpert=(slug:string)=>/^[a-z0-9-]{2,64}$/.test(slug)?read<{mode:'preview'|'live';expert:PublicExpert;ordering:'off'|'requests'|'live';signedIn:boolean}>('/'+slug):Promise.resolve(null);
