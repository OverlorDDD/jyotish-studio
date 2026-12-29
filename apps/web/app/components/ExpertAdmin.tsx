'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {readApiJson} from '../../lib/api-response';
import type {PortalLocale} from '../../lib/brand';
import {bioOf,LANGUAGES,OFFERS,say,SPECIALTIES,type Offer} from '../../lib/experts';
const API='/api/v1/experts/admin';
type Item={id:string;slug:string;email:string;role:string;status:string;changed:boolean;nameUk:string;nameEn:string;bioUk:string;bioEn:string;specialties:string[];languages:string[];offers:Offer[];commissionPercent:number;hasPhoto:boolean;reviewNote:string|null;academy:{id:string;level:string}[];diplomas:{id:string;title:string;school:string;year:number;status:string}[]};
export default function ExpertAdmin({locale}:{locale:PortalLocale}){
 const uk=locale==='uk',t=(a:string,b:string)=>uk?a:b,[data,setData]=useState<{mode:string;waiting:string[];profiles:Item[]}|null>(null),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const load=useCallback(()=>fetch(API,{credentials:'same-origin',cache:'no-store'}).then(r=>readApiJson<{mode:string;waiting:string[];profiles:Item[]}>(r)).then(setData),[]);
 useEffect(()=>{load().catch(e=>setError(e instanceof Error?e.message:String(e)));},[load]);
 async function send(path:string,payload:unknown,done:string){
  setBusy(true);setError('');setMessage('');
  try{const r=await fetch(API+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   if(!r.ok){const code=(await r.json().catch(()=>null) as {message?:string}|null)?.message;setError(code==='verifyDiploma'?t('Спершу підтвердьте хоча б один диплом.','Confirm at least one diploma first.'):code==='incomplete'?t('Анкета неповна або роль «Експерт» знято.','The profile is incomplete or the EXPERT role was removed.'):t('Не вдалося зберегти.','Could not save.'));return;}
   await load();setMessage(done);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 }
 const STATUS:Record<string,string>=uk?{DRAFT:'чернетка',SUBMITTED:'чекає перевірки',PUBLISHED:'у списку',PAUSED:'приховано',PENDING:'чекає перевірки',VERIFIED:'підтверджено',REJECTED:'відхилено'}:{DRAFT:'draft',SUBMITTED:'waiting for review',PUBLISHED:'listed',PAUSED:'hidden',PENDING:'waiting',VERIFIED:'confirmed',REJECTED:'rejected'};
 const MODE:Record<string,string>=uk?{off:'вимкнено, ніхто не бачить',preview:'перегляд, бачите лише ви',live:'відкрито для всіх'}:{off:'off, hidden from everyone',preview:'preview, administrators only',live:'live, open to everyone'};
 return <section className="as-role-panel" aria-label={t('Експерти','Experts')}>
  <h2>{t('Експерти','Experts')}</h2>
  <p className="as-muted">{t('Як додати: людина реєструється, ви нижче в списку користувачів даєте їй роль EXPERT, вона заповнює анкету у своєму кабінеті, ви перевіряєте дипломи й публікуєте.','To add someone: they register, you give them the EXPERT role in the user list below, they fill in the profile in their account, you check the diplomas and publish.')}</p>
  {error&&<p className="as-account-error" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  {data&&<><p>{t('Список на сайті: ','Public list: ')}<strong>{MODE[data.mode]||data.mode}</strong>{data.mode!=='off'&&<> · <Link href={'/'+locale+'/experts'}>{t('відкрити','open')}</Link></>}</p>
   {data.waiting.length>0&&<p>{t('Мають роль, але ще не почали анкету: ','Have the role but no profile yet: ')}{data.waiting.join(', ')}</p>}
   {data.profiles.map(p=><details key={p.id} open={p.status==='SUBMITTED'||p.changed}><summary><strong>{p.nameUk}</strong> · {p.email} · {STATUS[p.status]}{p.changed?t(' · змінено після перевірки',' · edited since review'):''}{p.role!=='EXPERT'?t(' · роль знято',' · role removed'):''}</summary>
    {/* eslint-disable-next-line @next/next/no-img-element -- administrator-only API image */}
    {p.hasPhoto&&<img src={'/api/v1/experts/'+p.slug+'/photo'} alt="" width={110} height={110} style={{borderRadius:12,objectFit:'cover'}}/>}
    <p style={{whiteSpace:'pre-line'}}>{bioOf(p,uk)}</p>
    <p>{p.specialties.map(s=>say(SPECIALTIES[s],uk)).join(', ')} · {p.languages.map(l=>say(LANGUAGES[l],uk)).join(', ')}</p>
    <p>{p.offers.map(o=>say(OFFERS[o.kind]?.name,uk)+': '+o.priceUah+' ₴ / $'+o.priceUsd).join(' · ')}</p>
    <ul>{p.academy.map(a=><li key={a.id}>Galaxiora Academy, {a.level}</li>)}{p.diplomas.map(d=><li key={d.id}>{d.title}, {d.school}, {d.year} · {STATUS[d.status]} · <a href={API+'/diplomas/'+d.id+'/file'}>{t('завантажити скан','download scan')}</a> <button type="button" disabled={busy||d.status==='VERIFIED'} onClick={()=>void send('/diplomas/'+d.id,{status:'VERIFIED'},t('Диплом підтверджено.','Diploma confirmed.'))}>{t('Підтвердити','Confirm')}</button> <button type="button" disabled={busy||d.status==='REJECTED'} onClick={()=>void send('/diplomas/'+d.id,{status:'REJECTED'},t('Диплом відхилено.','Diploma rejected.'))}>{t('Відхилити','Reject')}</button></li>)}</ul>
    <p>{p.status!=='PUBLISHED'&&<button type="button" disabled={busy} onClick={()=>void send('/'+p.id,{action:'publish'},t('Опубліковано.','Published.'))}>{t('Опублікувати','Publish')}</button>} {p.changed&&<button type="button" disabled={busy} onClick={()=>void send('/'+p.id,{action:'confirm'},t('Зміни прийнято.','Changes accepted.'))}>{t('Зміни перевірено','Changes checked')}</button>} {p.status==='PUBLISHED'&&<button type="button" disabled={busy} onClick={()=>void send('/'+p.id,{action:'hide'},t('Приховано.','Hidden.'))}>{t('Приховати','Hide')}</button>}</p>
    <form onSubmit={e=>{e.preventDefault();void send('/'+p.id,{action:'return',note:new FormData(e.currentTarget).get('note')},t('Повернуто на доопрацювання.','Returned for changes.'));}}><label>{t('Що виправити ','What to change ')}<input name="note" required minLength={5} maxLength={500}/></label> <button disabled={busy}>{t('Повернути','Return')}</button></form>
    <form onSubmit={e=>{e.preventDefault();void send('/'+p.id,{action:'share',commissionPercent:Number(new FormData(e.currentTarget).get('share'))},t('Комісію збережено.','Commission saved.'));}}><label>{t('Наша комісія, % ','Our commission, % ')}<input name="share" type="number" min={0} max={50} defaultValue={p.commissionPercent} required/></label> <button disabled={busy}>{t('Зберегти','Save')}</button></form>
   </details>)}</>}
 </section>;
}
