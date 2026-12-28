import 'server-only';
import {cookies} from 'next/headers';
import type {ShopCatalog} from './billing-shop';
/** null means the shop is closed for this visitor. The API decides, the web never guesses. */
export async function readShopCatalog():Promise<ShopCatalog|null>{
 try{
  const session=(await cookies()).get('jyotish_session')?.value;
  const response=await fetch((process.env.INTERNAL_API_ORIGIN||'http://127.0.0.1:4000')+'/api/v1/billing/catalog',
   {cache:'no-store',signal:AbortSignal.timeout(3000),headers:session?{Cookie:'jyotish_session='+session}:{}});
  return response.ok?await response.json() as ShopCatalog:null;
 }catch{return null;}
}
