'use client';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {readApiJson} from '../../lib/api-response';
import type {PortalLocale} from '../../lib/brand';
import {money,productTitle} from '../../lib/billing-shop';
const API='/api/v1/billing/admin/';
type Summary={mode:string;ready:boolean;missing:string[];products:string[];
 totals:{productCode:string;currency:string;status:string;count:number;amountMinor:number}[];
 recent:{id:string;createdAt:string;productCode:string;currency:string;amountMinor:number;status:string;user:{email:string}|null;partner:{code:string}|null}[];
 gifts:{id:string;key:string;createdAt:string;user:{email:string}}[]};
export default function BillingAdmin({locale}:{locale:PortalLocale}){
 const uk=locale==='uk',[data,setData]=useState<Summary|null>(null),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const load=useCallback(()=>fetch(API+'summary',{credentials:'same-origin',cache:'no-store'}).then(r=>readApiJson<Summary>(r)).then(setData),[]);
 useEffect(()=>{load().catch(e=>setError(e instanceof Error?e.message:String(e)));},[load]);
 async function send(path:string,payload:unknown,done:string){
  setBusy(true);setError('');setMessage('');
  try{await readApiJson(await fetch(API+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}));await load();setMessage(done);return true;}
  catch(e){setError(e instanceof Error?e.message:String(e));return false;}finally{setBusy(false);}
 }
 async function gift(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget,f=new FormData(form);if(await send('gifts',{email:f.get('email'),product:f.get('product')},uk?'Доступ відкрито.':'Access granted.'))form.reset();}
 const modes:Record<string,string>=uk?{off:'вимкнено, ніхто не бачить',preview:'перегляд, бачите лише ви',live:'відкрито для всіх'}:{off:'off, hidden from everyone',preview:'preview, administrators only',live:'live, open to everyone'};
 return <section className="as-role-panel" aria-label={uk?'Продажі':'Sales'}>
  <h2>{uk?'Продажі':'Sales'}</h2>
  {error&&<p className="as-account-error" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  {data&&<>
   <p>{uk?'Магазин: ':'Shop: '}<strong>{modes[data.mode]||data.mode}</strong>. {data.ready?(uk?'Оплату підключено.':'Payments are connected.'):data.mode!=='off'?(uk?'Для оплати бракує: ':'Missing for payments: ')+data.missing.join(', '):''} {data.mode!=='off'&&<Link href={'/'+locale+'/courses'}>{uk?'Сторінка курсів':'Courses page'}</Link>} {data.mode!=='off'&&<Link href={'/'+locale+'/report'}>{uk?'PDF-звіт':'PDF report'}</Link>}</p>
   {data.totals.length>0&&<ul>{data.totals.map(t=><li key={t.productCode+t.currency+t.status}>{productTitle(t.productCode,uk)}: {t.count} · {money(t.amountMinor,t.currency,uk)}{t.status==='REFUNDED'?(uk?' повернено':' refunded'):''}</li>)}</ul>}
   <h3>{uk?'Відкрити доступ безкоштовно':'Give free access'}</h3>
   <form onSubmit={gift}><label>Email <input name="email" type="email" required maxLength={254}/></label> <label>{uk?'Товар':'Item'} <select name="product">{data.products.map(p=><option key={p} value={p}>{productTitle(p,uk)}</option>)}</select></label> <button disabled={busy}>{uk?'Відкрити':'Grant'}</button></form>
   {data.gifts.length>0&&<ul>{data.gifts.map(g=><li key={g.id}>{g.user.email} · {(g.key==='report:natal'?(uk?'PDF-звіт':'PDF report'):g.key.replace('course:',''))} <button type="button" disabled={busy} onClick={()=>void send('gifts/'+g.id+'/revoke',{},uk?'Доступ закрито.':'Access revoked.')}>{uk?'Закрити':'Revoke'}</button></li>)}</ul>}
   <h3>{uk?'Останні замовлення':'Recent orders'}</h3>
   {data.recent.length?<div className="as-table-wrap"><table><thead><tr><th>{uk?'Коли':'When'}</th><th>Email</th><th>{uk?'Товар':'Product'}</th><th>{uk?'Сума':'Amount'}</th><th>{uk?'Стан':'Status'}</th><th>{uk?'Партнер':'Partner'}</th></tr></thead><tbody>{data.recent.map(o=><tr key={o.id}><td>{new Date(o.createdAt).toLocaleString(uk?'uk-UA':'en-US')}</td><td>{o.user?.email||'—'}</td><td>{productTitle(o.productCode,uk)}</td><td>{money(o.amountMinor,o.currency,uk)}</td><td>{o.status}</td><td>{o.partner?.code||''}</td></tr>)}</tbody></table></div>:<p className="as-muted">{uk?'Замовлень ще не було.':'No orders yet.'}</p>}
  </>}
 </section>;
}
