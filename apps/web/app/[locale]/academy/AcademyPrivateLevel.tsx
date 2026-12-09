'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {AcademyStudentPanel} from './AcademyStudentPanel';
import {LEVEL_II_IDS,lessonHref} from '../../../lib/academy-learning';
import styles from './Academy.module.css';
const API='/api/v1/academy',query='?course=beginner-ii';
const titles=['Planetary dignity: the condition of a graha','House roles, dispositor chains and planetary relationships','Planetary aspects and conjunctions','Planetary condition beyond sign dignity','Putting it together: an evidence-led D1 reading'];
const ukTitles=['Гідність планет','Ролі будинків, диспозитори та відносини планет','Аспекти та з’єднання планет','Стан планет поза гідністю знака','Комплексне читання карти D1'];
type Transcript={title:string;paragraphs:string[]}[];
function usePrivateAccess(){
 const [access,setAccess]=useState<'loading'|'allowed'|'denied'>('loading');
 useEffect(()=>{const c=new AbortController();setAccess('loading');fetch(API+'/state'+query,{credentials:'same-origin',cache:'no-store',signal:c.signal}).then(r=>{if(!c.signal.aborted)setAccess(r.ok?'allowed':'denied');}).catch(()=>{if(!c.signal.aborted)setAccess('denied');});return()=>c.abort();},[]);
 return access;
}
export function AcademyLevelIIEntry({locale}:{locale:'uk'|'en'}){
 const access=usePrivateAccess(),uk=locale==='uk';
 return <li><span aria-hidden="true">{access==='allowed'?'→':'🔒'}</span><div><strong>{access==='allowed'?<Link href={'/'+locale+'/academy?course=beginner-ii'}>Level II: {uk?'Сила планет та інтерпретація карти':'Planetary Strength & Chart Interpretation'}</Link>:<>Level II: {uk?'Сила планет та інтерпретація карти':'Planetary Strength & Chart Interpretation'}</>}</strong><small>{access==='allowed'?(uk?'Приватний перегляд адміністратора · Безкоштовно':'Private admin preview · Free'):(uk?'Coming soon · Платний':'Coming soon · Paid')}</small></div></li>;
}
export function AcademyPrivateLevel({locale,lessonId}:{locale:'uk'|'en';lessonId?:string}){
 const access=usePrivateAccess(),uk=locale==='uk';
 const [transcript,setTranscript]=useState<Transcript|null>(null);
 const [transcriptFailed,setTranscriptFailed]=useState(false);
 useEffect(()=>{setTranscript(null);setTranscriptFailed(false);if(access!=='allowed'||!lessonId)return;const c=new AbortController();fetch(API+'/private/transcript/'+encodeURIComponent(lessonId)+query,{credentials:'same-origin',cache:'no-store',signal:c.signal}).then(async r=>{if(!r.ok)throw Error();const value=await r.json() as Transcript;if(!c.signal.aborted)setTranscript(value);}).catch(()=>{if(!c.signal.aborted)setTranscriptFailed(true);});return()=>c.abort();},[access,lessonId]);
 const i=lessonId?LEVEL_II_IDS.findIndex(id=>id===lessonId):-1;
 return <article className={styles.page}><div className={styles.actionRow}><Link href={'/'+locale+'/academy'}>{uk?'← До Академії':'← Academy'}</Link><Link href={'/'+locale+'/academy/verify'}>{uk?'Перевірити сертифікат':'Verify certificate'}</Link></div>
 <header className={styles.hero}><p className={styles.eyebrow}>GALAXIORA ACADEMY · BEGINNER II</p><h1>{uk?'Сила планет та інтерпретація карти':'Planetary Strength & Chart Interpretation'}</h1>{access==='allowed'&&<p>{uk?'5 уроків англійською · Приватний перегляд адміністратора · Безкоштовно':'5 English lessons · Private admin preview · Free'}</p>}</header>
 {access==='loading'?<p role="status">{uk?'Перевіряємо доступ…':'Checking access…'}</p>:access!=='allowed'?<p role="status">{uk?'🔒 Курс поки закритий або недоступний.':'🔒 This course is not yet available.'}</p>:<AcademyStudentPanel course="beginner-ii" lessonId={lessonId} canMark={i>=0} locale={locale} outline={LEVEL_II_IDS.map((id,i)=>({id,title:uk?ukTitles[i]:titles[i]}))}
 frame={lessonId&&i>=0?{title:'OpenMAIC — '+titles[i],src:API+'/private/lesson/'+encodeURIComponent(lessonId)+query,tracked:true}:undefined}
 future={<><h2>{uk?'Наступні рівні':'Next levels'}</h2><p>🔒 Level III–V · Coming soon</p></>}
 resources={<><div className={styles.actions}><a href={API+'/private/guide'+query}>{uk?'Завантажити довідник Level II (EN, PDF)':'Download Level II Reference Guide (EN, PDF)'}</a><Link href={'/'+locale+'/astrology/jyotish'}>{uk?'Відкрити натальну карту':'Open birth chart calculator'}</Link></div>{transcript?<details className={styles.transcript} lang="en"><summary>Read the full lesson transcript</summary>{transcript.map((s,i)=><section key={i}><h3>{i+1}. {s.title}</h3>{s.paragraphs.map((p,j)=><p key={j}>{p}</p>)}</section>)}</details>:transcriptFailed?<p role="status">Transcript unavailable.</p>:null}</>}>
 {i>=0?<><p className={styles.eyebrow}>LESSON {String(i+1).padStart(2,'0')} · ENGLISH</p><h2 lang="en">{titles[i]}</h2></>:<><h2>{uk?'Програма другого рівня':'Level II syllabus'}</h2><p>{uk?'П’ять уроків, практичні тести та фінальний іспит.':'Five lessons, practice quizzes and a final assessment.'}</p><Link href={lessonHref(locale,LEVEL_II_IDS[0],'beginner-ii')}>{uk?'Почати навчання':'Start learning'}</Link></>}
 </AcademyStudentPanel>}
 </article>;
}
