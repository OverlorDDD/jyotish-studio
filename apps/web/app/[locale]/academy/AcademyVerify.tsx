'use client';
import {useEffect,useState,type FormEvent} from 'react';
import styles from './Academy.module.css';
type Result={status:'valid'|'revoked'|'not_found';id?:string;issuer?:string;course?:string;level?:string;issuedAt?:string;displayName?:string};
export default function AcademyVerify({initial,locale}:{initial:string;locale:string}){
 const uk=locale==='uk';
 const [number,setNumber]=useState(initial),[result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function check(value:string,signal?:AbortSignal){
  setBusy(true);setError('');setResult(null);
  try{const r=await fetch('/api/v1/academy/verify?number='+encodeURIComponent(value.trim()),{cache:'no-store',signal});if(!r.ok)throw new Error();const data=await r.json() as Result;if(!signal?.aborted)setResult(data);}
  catch{if(!signal?.aborted)setError(uk?'Перевірка тимчасово недоступна.':'Verification is temporarily unavailable.');}
  finally{if(!signal?.aborted)setBusy(false);}
 }
 useEffect(()=>{if(!initial)return;const controller=new AbortController();void check(initial,controller.signal);return()=>controller.abort();},[initial]);
 function submit(ev:FormEvent){ev.preventDefault();void check(number);}
 const diploma=(result?.id||number.trim()).startsWith('GA-JY-IV-');
 return <section className={styles.studentPanel}><form onSubmit={submit}><label>{uk?'Номер сертифіката або диплома':'Certificate or diploma number'}<input value={number} maxLength={64} required placeholder="GA-JY-I-…" onChange={ev=>{setNumber(ev.target.value);setResult(null);}}/></label><button disabled={busy} type="submit">{busy?(uk?'Перевіряємо…':'Checking…'):(uk?'Перевірити':diploma?'Verify diploma':'Verify certificate')}</button></form>
 {error&&<p role="alert">{error}</p>}
 {result&&<div role="status" className={styles.certPanel}><h2>{result.status==='valid'?diploma?(uk?'Диплом дійсний':'Valid diploma'):(uk?'Сертифікат дійсний':'Valid certificate'):result.status==='revoked'?diploma?(uk?'Диплом відкликано':'Diploma revoked'):(uk?'Сертифікат відкликано':'Certificate revoked'):diploma?(uk?'Диплом не знайдено':'Diploma not found'):(uk?'Сертифікат не знайдено':'Certificate not found')}</h2>
 {result.status==='valid'&&<><p>{result.issuer}</p><p>{result.course} · {result.level}</p><p>{uk?'Видано':'Issued'}: {result.issuedAt}</p><p className={styles.breakWord}>{result.id}</p><p>{result.displayName||(uk?'Ім’я власника не є публічним.':'The holder’s name is private.')}</p><p className={styles.small}>{uk?'Перевірка підтверджує запис у реєстрі Академії. Особу власника потрібно перевірити окремо.':'This verifies the Academy record. Please check the holder’s identity separately.'}</p></>}</div>}
 </section>;
}
