'use client';
import {useEffect,useState,type FormEvent} from 'react';
import Link from 'next/link';
import styles from './Academy.module.css';
import {emitAcademyMetric} from '../../../lib/first-party-analytics';
const lessonMetrics={'your-first-birth-chart':'academy_lesson_01','signs-and-grahas':'academy_lesson_02','lagna-and-houses':'academy_lesson_03','moon-and-nakshatras':'academy_lesson_04','first-chart-reading':'academy_lesson_05'} as const;
export function AcademyInterest({locale}:{locale:string}){const [clicked,setClicked]=useState(false);return <div><button type="button" disabled={clicked} onClick={()=>{emitAcademyMetric('academy_next_level_interest');setClicked(true);}}>{clicked?(locale==='uk'?'Дякуємо за інтерес!':'Thank you for your interest!'):(locale==='uk'?'Мене цікавлять наступні рівні':'I’m interested in future levels')}</button></div>;}

type Certificate={id:string;displayName:string;deliveryEmail:string;issuedAt:string;revokedAt:string|null;deliveryState:string;publicName:boolean};
type State={email:string;enrollment:null|{completed:string[];lastLesson:string|null;passedAt:string|null;certificate:Certificate|null}};
type Exam={attemptId:string;version:string;questions:{id:string;prompt:string;options:{id:string;text:string}[]}[]};
type Grade={correct:number;total:number;percent:number;passed:boolean};
const API='/api/v1/academy';
const notice='Beginner I and its certificate are free. Subsequent levels and their certificates will be paid. Prices will be announced when they become available.';
async function api<T>(path:string,data?:object):Promise<T>{
 const r=await fetch(API+path,{credentials:'same-origin',cache:'no-store',...(data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});
 if(!r.ok){if(r.status===401)throw new Error('SIGN_IN_REQUIRED');const err=await r.json().catch(()=>null);throw new Error(typeof err?.message==='string'?err.message:'Academy request failed. Please try again.');}
 return r.json() as Promise<T>;
}
export function AcademyStudentPanel({lessonId,canMark,locale='en'}:{lessonId:string;canMark:boolean;locale?:string}){
 const [state,setState]=useState<State|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [exam,setExam]=useState<Exam|null>(null),[answers,setAnswers]=useState<Record<string,string>>({}),[grade,setGrade]=useState<Grade|null>(null);
 const [displayName,setDisplayName]=useState(''),[email,setEmail]=useState(''),[publicName,setPublicName]=useState(false),[challenge,setChallenge]=useState(''),[code,setCode]=useState('');
 async function load(){const s=await api<State>('/state');setState(s);setEmail(old=>old||s.email);}
 useEffect(()=>{let active=true;api<State>('/state').then(s=>{if(active){setState(s);setEmail(s.email);}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
 async function run(task:()=>Promise<void>){setBusy(true);setError('');setMessage('');try{await task();}catch(e){setError(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}}
 const e=state?.enrollment,cert=e?.certificate;
 function personalize(ev:FormEvent<HTMLFormElement>){ev.preventDefault();void run(async()=>{
  if(!challenge){const result=await api<{challengeId:string}>('/certificate/code',{email});setChallenge(result.challengeId);setMessage('Check your inbox for the six-digit verification code.');}
  else{await api('/certificate/claim',{displayName,email,publicName,challengeId:challenge,code});emitAcademyMetric('academy_certificate_issued');await load();setChallenge('');setCode('');setMessage('Your certificate is ready.');}
 });}
 return <section className={styles.studentPanel} aria-label="My Academy progress">
  <h2>My learning progress</h2>
  {error==='SIGN_IN_REQUIRED'?<p><Link href={'/'+locale+'/account'}>Sign in to save progress and earn your certificate.</Link></p>:!state?<><p>{error?'Academy service is unavailable.':'Loading your progress…'}</p>{error&&<button disabled={busy} onClick={()=>void run(load)}>Retry</button>}</>:!e?<><p>Enroll for free to track your lessons and take the final exam.</p><button disabled={busy} onClick={()=>void run(async()=>{await api('/enroll',{});emitAcademyMetric('academy_enroll');await load();})}>Enroll for free</button></>:<>
   <label>Lessons completed: {e.completed.length} / 5</label><progress max={5} value={e.completed.length}/>
   <div className={styles.actionRow}><button disabled={busy||!canMark} onClick={()=>void run(async()=>{await api('/progress/'+encodeURIComponent(lessonId),{complete:false});await load();setMessage('Your place has been saved.');})}>Save my place</button><button disabled={busy||!canMark||e.completed.includes(lessonId)} onClick={()=>void run(async()=>{await api('/progress/'+encodeURIComponent(lessonId),{complete:true});const metric=lessonMetrics[lessonId as keyof typeof lessonMetrics];if(metric)emitAcademyMetric(metric);await load();setMessage('Lesson marked complete.');})}>{e.completed.includes(lessonId)?'Lesson completed':'Mark lesson complete'}</button></div>
   <p className={styles.small}>Completion is your own confirmation that you have studied the lesson. The official assessment is graded on the server.</p>
   {!e.passedAt&&<><h3>Final assessment</h3><p>25 questions · pass at 80% · up to five free attempts per UTC day.</p>
    {!exam?<button disabled={busy||e.completed.length!==5} onClick={()=>void run(async()=>{setExam(await api<Exam>('/exam/start',{}));setAnswers({});setGrade(null);})}>{e.completed.length===5?'Start final exam':'Complete all five lessons first'}</button>:<form onSubmit={ev=>{ev.preventDefault();void run(async()=>{const g=await api<Grade>('/exam/submit',{attemptId:exam.attemptId,answers:exam.questions.map(q=>({id:q.id,option:answers[q.id]}))});setGrade(g);emitAcademyMetric(g.passed?'academy_exam_pass':'academy_exam_fail');setExam(null);await load();});}}>
     <p>{Object.keys(answers).length} / {exam.questions.length} answered</p>
     {exam.questions.map((q,i)=><fieldset key={q.id}><legend>{i+1}. {q.prompt}</legend>{q.options.map(o=><label className={styles.choice} key={o.id}><input type="radio" name={q.id} value={o.id} checked={answers[q.id]===o.id} onChange={()=>setAnswers(old=>({...old,[q.id]:o.id}))}/>{o.text}</label>)}</fieldset>)}
     <button type="submit" disabled={busy||Object.keys(answers).length!==exam.questions.length}>Submit final assessment</button>
    </form>}
   </>}
   {grade&&<p role="status">{grade.passed?'Passed!':'Not yet passed. Review your lessons and try again.'} {grade.correct}/{grade.total} ({grade.percent}%).</p>}
   {e.passedAt&&<section className={styles.certPanel}><h3>Congratulations, graduate!</h3>
    {!cert?<><p>You have passed the official Beginner I assessment. Personalize your free certificate.</p><form onSubmit={personalize}>
     <label>Full name as it should appear on your certificate<input autoComplete="name" maxLength={100} required value={displayName} onChange={ev=>setDisplayName(ev.target.value)}/></label>
     <label>Email address<input type="email" autoComplete="email" maxLength={150} required value={email} onChange={ev=>{setEmail(ev.target.value);setChallenge('');setCode('');}}/></label>
     <label className={styles.choice}><input type="checkbox" checked={publicName} onChange={ev=>setPublicName(ev.target.checked)}/>Allow my name to appear on the public certificate verification page.</label>
     <div className={styles.certificatePreview}><small>GALAXIORA ACADEMY</small><p>Certificate of Achievement</p><strong>{displayName.trim()||'Your name'}</strong><p>Foundations of Vedic Astrology<br/>BEGINNER I</p><small>Preview — not a credential</small></div>
     {challenge&&<label>Email verification code<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={ev=>setCode(ev.target.value)}/></label>}
     <div className={styles.actionRow}><button disabled={busy} type="submit">{challenge?'Verify email & issue certificate':'Send verification code'}</button>{challenge&&<button type="button" disabled={busy} onClick={()=>void run(async()=>{const result=await api<{challengeId:string}>('/certificate/code',{email});setChallenge(result.challengeId);setCode('');setMessage('A new code was requested.');})}>Request new code</button>}</div>
    </form></>:<><p>{cert.displayName} · Beginner I</p><p>Certificate number: <strong className={styles.breakWord}>{cert.id}</strong></p><p>{cert.revokedAt?'Revoked':cert.deliveryState==='accepted'?'Email accepted by the mail provider. Check your inbox.':'Your PDF is available even if email delivery has not succeeded.'}</p>{!cert.revokedAt&&<div className={styles.actionRow}><a href={API+'/certificate/pdf'}>Download certificate (PDF)</a><Link href={'/'+locale+'/academy/verify?number='+encodeURIComponent(cert.id)}>Verify certificate</Link>{cert.deliveryState!=='accepted'&&<button disabled={busy} onClick={()=>void run(async()=>{await api('/certificate/send',{});await load();})}>Retry email delivery</button>}</div>}</>}
    <p>{notice}</p><p>Levels II–V · Coming soon</p>
   </section>}
  </>}
  {message&&<p role="status">{message}</p>}{error&&error!=='SIGN_IN_REQUIRED'&&<p role="alert">{error}</p>}
 </section>;
}
export function AcademyAccountProgress({locale}:{locale:string}){
 const [state,setState]=useState<State|null>(null);
 useEffect(()=>{let active=true;api<State>('/state').then(s=>{if(active)setState(s);}).catch(()=>{});return()=>{active=false;};},[]);
 const e=state?.enrollment,uk=locale==='uk';if(!e)return null;
 return <section className={styles.studentPanel}><h2>Galaxiora Academy</h2><p>{uk?'Уроків завершено':'Lessons completed'}: {e.completed.length}/5</p><progress max={5} value={e.completed.length}/><p>{e.passedAt?(uk?'Іспит складено':'Final exam passed'):(uk?'Навчання триває':'Learning in progress')}</p><Link href={'/'+locale+'/academy?language=en'+(e.lastLesson?'&lesson='+encodeURIComponent(e.lastLesson):'')}>{uk?'Продовжити навчання':'Resume learning'}</Link>{e.certificate&&!e.certificate.revokedAt&&<p><a href={API+'/certificate/pdf'}>{uk?'Завантажити сертифікат':'Download certificate'}</a></p>}</section>;
}
