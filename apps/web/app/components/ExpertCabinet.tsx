'use client';
import {useEffect,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {readApiJson} from '../../lib/api-response';
import {LANGUAGES,OFFERS,say,SPECIALTIES,type Offer} from '../../lib/experts';
import {fileBase64,shrinkImage} from '../../lib/upload-image';
import styles from './ExpertCabinet.module.css';
const API='/api/v1/experts/me';
type Diploma={id:string;title:string;school:string;year:number;status:'PENDING'|'VERIFIED'|'REJECTED'};
type Profile={slug:string;status:'DRAFT'|'SUBMITTED'|'PUBLISHED'|'PAUSED';nameUk:string;nameEn:string;bioUk:string;bioEn:string;practiceSince:number|null;specialties:string[];languages:string[];offers:Offer[];commissionPercent:number;reviewNote:string|null;updatedAt:string;hasPhoto:boolean;diplomas:Diploma[]};
type State={profile:Profile|null;academy:{id:string;title:string;level:string}[];missing:string[]};
const PRICE:Record<string,Offer>={question:{kind:'question',priceUah:450,priceUsd:19,days:2},natal:{kind:'natal',priceUah:1900,priceUsd:89,days:5},compatibility:{kind:'compatibility',priceUah:1900,priceUsd:89,days:5},year:{kind:'year',priceUah:1900,priceUsd:89,days:7}};
const EMPTY={nameUk:'',nameEn:'',bioUk:'',bioEn:'',practiceSince:'',specialties:[] as string[],languages:['uk'],offers:[] as Offer[]};
type Form=typeof EMPTY;
export default function ExpertCabinet({locale}:{locale:'uk'|'en'}){
 const uk=locale==='uk',t=(a:string,b:string)=>uk?a:b;
 const [state,setState]=useState<State|null>(null),[form,setForm]=useState<Form>(EMPTY),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[note,setNote]=useState('');
 const NEED:Record<string,string>={bio:t('розповідь про себе, щонайменше 80 знаків','a bio of at least 80 characters'),specialties:t('спеціалізація','a specialty'),languages:t('мова','a language'),offers:t('хоча б одна консультація з ціною','at least one priced consultation'),photo:t('фото','a photo'),diploma:t('диплом','a diploma')};
 const WRONG:Record<string,string>={contacts:t('Приберіть телефон, пошту, посилання й нікнейми. Клієнти замовляють на сайті.','Remove phone numbers, emails, links and handles. Clients order on the site.'),name:t('Перевірте ім’я.','Check your name.'),bio:t('Текст про себе задовгий або містить недозволені символи.','The bio is too long or contains characters we cannot accept.'),practiceSince:t('Перевірте рік початку практики.','Check the year you started.'),offers:t('Ціна: 200–20 000 грн і 10–500 $. Строк: 1–14 днів.','Price: 200–20,000 UAH and $10–500. Time: 1–14 days.'),diploma:t('Заповніть назву, школу й рік диплома.','Fill in the diploma title, school and year.'),file:t('Файл не підходить. Потрібне фото JPG чи PNG або PDF до 1 МБ.','We cannot read this file. Use a JPG or PNG image, or a PDF up to 1 MB.'),diplomaLimit:t('Можна додати до 8 дипломів.','You can add up to 8 diplomas.'),consent:t('Потрібна згода на публікацію анкети.','Please agree to publish the profile.'),incomplete:t('Анкета ще не повна.','The profile is not complete yet.')};
 function accept(next:State,reset=true){setState(next);const p=next.profile;if(p&&reset)setForm({nameUk:p.nameUk,nameEn:p.nameEn,bioUk:p.bioUk,bioEn:p.bioEn,practiceSince:p.practiceSince?String(p.practiceSince):'',specialties:p.specialties,languages:p.languages,offers:p.offers});}
 useEffect(()=>{const c=new AbortController();fetch(API,{credentials:'same-origin',cache:'no-store',signal:c.signal}).then(r=>readApiJson<State>(r)).then(s=>accept(s)).catch(()=>{if(!c.signal.aborted)setError(uk?'Не вдалося відкрити анкету. Оновіть сторінку.':'We could not open your profile. Please reload the page.');});return()=>c.abort();},[uk]);
 async function send(path:string,payload:unknown,done:string,reset=true){
  setBusy(true);setError('');setNote('');
  try{
   const r=await fetch(API+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   if(!r.ok){const code=(await r.json().catch(()=>null) as {message?:string}|null)?.message||'';setError(WRONG[code]||t('Не вдалося зберегти. Спробуйте ще раз.','We could not save this. Please try again.'));return false;}
   accept(await r.json() as State,reset);setNote(done);return true;
  }catch{setError(t('Немає зв’язку із сайтом. Спробуйте ще раз.','No connection. Please try again.'));return false;}finally{setBusy(false);}
 }
 const save=(e:FormEvent)=>{e.preventDefault();void send('',{...form,practiceSince:form.practiceSince?Number(form.practiceSince):null,consent},t('Збережено.','Saved.'));};
 async function photo(file?:File){if(!file)return;try{await send('/photo',{data:await shrinkImage(file,900)},t('Фото додано.','Photo added.'),false);}catch{setError(WRONG.file);}}
 async function diploma(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const el=e.currentTarget,f=new FormData(el),file=f.get('file');if(!(file instanceof File)||!file.size)return;
  try{const data=file.type==='application/pdf'?await fileBase64(file):await shrinkImage(file,2000);if(await send('/diplomas',{title:f.get('title'),school:f.get('school'),year:Number(f.get('year')),data},t('Диплом додано, чекає перевірки.','Diploma added, waiting for review.'),false))el.reset();}catch{setError(WRONG.file);}
 }
 const toggle=(key:'specialties'|'languages',id:string)=>setForm(f=>({...f,[key]:f[key].includes(id)?f[key].filter(x=>x!==id):[...f[key],id]}));
 const offer=(kind:string,change:Partial<Offer>)=>setForm(f=>({...f,offers:f.offers.map(o=>o.kind===kind?{...o,...change}:o)}));
 const p=state?.profile;
 return <section className={styles.box} aria-label={t('Кабінет експерта','Expert cabinet')}>
  <h2>{t('Кабінет експерта','Expert cabinet')}</h2>
  {!state&&!error&&<p role="status">{t('Відкриваємо анкету…','Opening your profile…')}</p>}
  {p&&<p className={styles.status} role="status">{p.status==='PUBLISHED'?t('Анкета в списку експертів.','Your profile is in the expert list.'):p.status==='SUBMITTED'?t('Анкета на перевірці. Після неї вона з’явиться в списку.','Your profile is being reviewed. It will appear in the list after that.'):p.status==='PAUSED'?t('Анкету приховано зі списку.','Your profile is hidden from the list.'):t('Чернетка. Клієнти її не бачать.','Draft. Clients cannot see it.')}{p.reviewNote&&<><br/><strong>{t('Що виправити: ','What to change: ')}</strong>{p.reviewNote}</>}</p>}
  {state&&<form onSubmit={save}>
   <label>{t('Ім’я українською','Name in Ukrainian')}<input required minLength={2} maxLength={60} value={form.nameUk} onChange={e=>setForm({...form,nameUk:e.target.value})}/></label>
   <label>{t('Ім’я англійською','Name in English')}<input maxLength={60} value={form.nameEn} onChange={e=>setForm({...form,nameEn:e.target.value})}/></label>
   <label>{t('Про себе українською: досвід, підхід, з чим до вас приходять','About you in Ukrainian: experience, approach, typical questions')}<textarea maxLength={1500} value={form.bioUk} onChange={e=>setForm({...form,bioUk:e.target.value})}/></label>
   <label>{t('Про себе англійською, якщо працюєте з іноземцями','About you in English, if you work with foreign clients')}<textarea maxLength={1500} value={form.bioEn} onChange={e=>setForm({...form,bioEn:e.target.value})}/></label>
   <label>{t('Практикуєте з року','Practising since')}<input type="number" min={1950} max={new Date().getFullYear()} value={form.practiceSince} onChange={e=>setForm({...form,practiceSince:e.target.value})}/></label>
   <fieldset><legend>{t('Спеціалізація','Specialties')}</legend><div className={styles.row}>{Object.entries(SPECIALTIES).map(([id,n])=><label key={id} className={styles.check}><input type="checkbox" checked={form.specialties.includes(id)} onChange={()=>toggle('specialties',id)}/>{say(n,uk)}</label>)}</div></fieldset>
   <fieldset><legend>{t('Мови консультацій','Consultation languages')}</legend><div className={styles.row}>{Object.entries(LANGUAGES).map(([id,n])=><label key={id} className={styles.check}><input type="checkbox" checked={form.languages.includes(id)} onChange={()=>toggle('languages',id)}/>{say(n,uk)}</label>)}</div></fieldset>
   <fieldset><legend>{t('Консультації та ціни','Consultations and prices')}</legend>
    {Object.entries(OFFERS).map(([kind,o])=>{const on=form.offers.find(x=>x.kind===kind);return <div key={kind} className={styles.offer}><label className={styles.check}><input type="checkbox" checked={!!on} onChange={()=>setForm(f=>({...f,offers:on?f.offers.filter(x=>x.kind!==kind):[...f.offers,PRICE[kind]]}))}/>{say(o.name,uk)}</label>
     {on&&<><label>{t('Ціна, грн','Price, UAH')}<input type="number" min={200} max={20000} value={on.priceUah} onChange={e=>offer(kind,{priceUah:Number(e.target.value)})}/></label><label>{t('Ціна, $','Price, $')}<input type="number" min={10} max={500} value={on.priceUsd} onChange={e=>offer(kind,{priceUsd:Number(e.target.value)})}/></label><label>{t('Строк, днів','Days to deliver')}<input type="number" min={1} max={14} value={on.days} onChange={e=>offer(kind,{days:Number(e.target.value)})}/></label></>}</div>;})}
    <p className={styles.quiet}>{t('Комісія Galaxiora ','Galaxiora commission: ')}{p?.commissionPercent??30}% {t('від ціни. Податки з вашої частини рахуються окремо, за договором.','of the price. Taxes on your share are calculated separately under your contract.')}</p>
   </fieldset>
   {!p&&<label className={styles.check}><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{t('Погоджуюся, що після перевірки сайт покаже моє ім’я, фото, опис, дипломи й ціни','I agree that after review the site will show my name, photo, bio, diplomas and prices')}</label>}
   <button disabled={busy}>{t('Зберегти анкету','Save profile')}</button>
  </form>}
  {p&&<><h3>{t('Фото','Photo')}</h3>
   {/* eslint-disable-next-line @next/next/no-img-element -- owner-only API image */}
   {p.hasPhoto&&<img className={styles.photo} src={'/api/v1/experts/'+p.slug+'/photo?v='+encodeURIComponent(p.updatedAt)} alt={t('Ваше фото','Your photo')}/>}
   <label>{t('JPG або PNG, обличчя по центру','JPG or PNG, face in the centre')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{void photo(e.target.files?.[0]);e.target.value='';}}/></label>
   <h3>{t('Дипломи','Diplomas')}</h3>
   <p className={styles.quiet}>{t('Скан бачите лише ви та адміністратор. На сторінці буде назва, школа й рік.','Only you and the administrator can see the scan. The page shows the title, school and year.')}</p>
   <ul>{state.academy.map(d=><li key={d.id}>Galaxiora Academy, {d.level}: {d.title} · {t('додано автоматично','added automatically')}</li>)}
    {p.diplomas.map(d=><li key={d.id}>{d.title}, {d.school}, {d.year} · {d.status==='VERIFIED'?t('перевірено','checked'):d.status==='REJECTED'?t('не підтверджено','not confirmed'):t('чекає перевірки','waiting for review')} <button type="button" className={styles.plain} disabled={busy} onClick={()=>void send('/diplomas/'+d.id+'/delete',{},t('Диплом видалено.','Diploma removed.'),false)}>{t('Видалити','Remove')}</button></li>)}</ul>
   <form onSubmit={e=>void diploma(e)}><label>{t('Назва диплома або курсу','Diploma or course title')}<input name="title" required minLength={2} maxLength={120}/></label><label>{t('Школа','School')}<input name="school" required minLength={2} maxLength={120}/></label><label>{t('Рік','Year')}<input name="year" type="number" required min={1950} max={new Date().getFullYear()}/></label><label>{t('Скан: JPG, PNG або PDF до 1 МБ','Scan: JPG, PNG, or PDF up to 1 MB')}<input name="file" type="file" required accept="image/jpeg,image/png,image/webp,application/pdf"/></label><button className={styles.plain} disabled={busy}>{t('Додати диплом','Add diploma')}</button></form>
   {(p.status==='DRAFT'||p.status==='PAUSED')&&<>{state.missing.length>0&&<p>{t('Щоб надіслати на перевірку, додайте: ','Before review, please add: ')}{state.missing.map(x=>NEED[x]||x).join(', ')}.</p>}<button type="button" disabled={busy||state.missing.length>0} onClick={()=>void send('/submit',{},t('Надіслано на перевірку.','Sent for review.'),false)}>{t('Надіслати на перевірку','Send for review')}</button></>}
   {(p.status==='PUBLISHED'||p.status==='SUBMITTED')&&<button type="button" className={styles.plain} disabled={busy} onClick={()=>void send('/pause',{},t('Анкету приховано.','Profile hidden.'),false)}>{t('Приховати анкету','Hide profile')}</button>}
   {p.status==='PUBLISHED'&&<Link href={'/'+locale+'/experts/'+p.slug}>{t('Моя сторінка','My page')}</Link>}</>}
  {error&&<p className={styles.error} role="alert">{error}</p>}{note&&<p role="status">{note}</p>}
 </section>;
}
