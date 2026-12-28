'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {AcademyStudentPanel} from './AcademyStudentPanel';
import {LEVEL_II_IDS,LEVEL_III_IDS,LEVEL_IV_IDS,LEVEL_V_IDS,type CourseSlug} from '../../../lib/academy-learning';
import styles from './Academy.module.css';
const API='/api/v1/academy';
type PrivateCourse=Exclude<CourseSlug,'beginner-i'>;
const titles=['Planetary dignity: the condition of a graha','House roles, dispositor chains and planetary relationships','Planetary aspects and conjunctions','Planetary condition beyond sign dignity','Putting it together: an evidence-led D1 reading'];
const ukTitles=['Стан планет у знаках','Ролі будинків, диспозитори та відносини планет','Аспекти та з’єднання планет','Стан планет та інші чинники сили','Комплексне читання карти D1'];
const III_TITLES=['From house roles to yogakaraka','Testing planetary yogas in D1','Navamsa D9: from longitude to meaning','Dashamsa D10 and choosing relevant vargas','Integrated practice: a defensible D1–D9–D10 reading'];
const III_UK=['Від управителів будинків до йога-карак','Перевірка планетарних йог у D1','Навамша D9: від розрахунку до значення','Дашамша D10 та вибір відповідних варг','Комплексна практика D1–D9–D10'];
function config(course:PrivateCourse,uk:boolean){
 if(course==='integrated-v')return {
  level:'V',label:'PRACTITIONER V',ids:LEVEL_V_IDS,title:uk?'Комплексна практика Джйотіш':'Integrated Jyotish Practice',
  titles:["Whose name goes on the wall?","Who gets the final say?","Can Maya do both?","Why is Jupiter back in Cancer?","Who chooses the last frame?"],
  ukTitles:['Чиє ім’я буде на стіні?','За ким останнє слово?','Чи встигне Мая зробити обидві справи?','Чому Юпітер знову в Раку?','Хто вибирає останній кадр?']
 };
 if(course==='timing-iv')return {
  level:'IV',label:'PRACTITIONER IV',ids:LEVEL_IV_IDS,title:uk?'Періоди та прогностичні методи':'Timing & Predictive Techniques',
  titles:['Vimshottari and the first major period','Mahadasha and antardasha','Reading period rulers in the birth chart','Gochar from the ascendant and the Moon','Timing synthesis and the chart in practice'],
  ukTitles:['Вімшоттарі та перший великий період','Махадаша й антардаша','Управителі періодів у натальній карті','Гочара від лагни й Місяця','Як поєднати періоди, натальну карту й транзити']
 };
 const third=course==='practitioner-iii';
 return {level:third?'III':'II',label:third?'PRACTITIONER III':'BEGINNER II',ids:third?LEVEL_III_IDS:LEVEL_II_IDS,titles:third?III_TITLES:titles,ukTitles:third?III_UK:ukTitles,title:third?(uk?'Планетарні йоги та практика дробових карт':'Planetary Yogas & Divisional Chart Practice'):(uk?'Сила планет та інтерпретація карти':'Planetary Strength & Chart Interpretation')};
}
type Transcript={title:string;paragraphs:string[]}[];
function usePrivateAccess(course:PrivateCourse){
 const query='?course='+course;
 const [access,setAccess]=useState<'loading'|'allowed'|'guest'|'denied'>('loading');
 useEffect(()=>{const c=new AbortController();setAccess('loading');fetch(API+'/state'+query,{credentials:'same-origin',cache:'no-store',signal:c.signal}).then(r=>{if(!c.signal.aborted)setAccess(r.ok?'allowed':r.status===401?'guest':'denied');}).catch(()=>{if(!c.signal.aborted)setAccess('denied');});return()=>c.abort();},[query]);
 return access;
}
export function AcademyPrivateEntry({locale,course}:{locale:'uk'|'en';course:PrivateCourse}){
 const access=usePrivateAccess(course),uk=locale==='uk',cfg=config(course,uk);
 return <li><span aria-hidden="true">{access==='allowed'?'→':'🔒'}</span><div><strong>{access==='allowed'?<Link href={'/'+locale+'/academy?course='+course}>Level {cfg.level}: {cfg.title}</Link>:<>Level {cfg.level}: {cfg.title}</>}</strong><small>{access==='allowed'?(uk?'5 уроків · Іспит і диплом':'5 lessons · Exam and diploma'):access==='guest'?(uk?'Увійдіть, щоб перевірити доступ':'Sign in to check access'):access==='loading'?'…':(uk?'Доступ обмежений':'Access restricted')}</small></div></li>;
}
export function AcademyLevelIIEntry({locale}:{locale:'uk'|'en'}){return <AcademyPrivateEntry locale={locale} course="beginner-ii"/>;}
export function AcademyPrivateLevel({locale,lessonId,course='beginner-ii',shop=false}:{shop?:boolean;locale:'uk'|'en';lessonId?:string;course?:PrivateCourse}){
 const access=usePrivateAccess(course),uk=locale==='uk',cfg=config(course,uk),query='?course='+course;
 const [transcript,setTranscript]=useState<Transcript|null>(null);
 const [transcriptFailed,setTranscriptFailed]=useState(false);
 useEffect(()=>{setTranscript(null);setTranscriptFailed(false);if(access!=='allowed'||!lessonId)return;const c=new AbortController();fetch(API+'/private/transcript/'+encodeURIComponent(lessonId)+query,{credentials:'same-origin',cache:'no-store',signal:c.signal}).then(async r=>{if(!r.ok)throw Error();const value=await r.json() as Transcript;if(!c.signal.aborted)setTranscript(value);}).catch(()=>{if(!c.signal.aborted)setTranscriptFailed(true);});return()=>c.abort();},[access,lessonId,query]);
 const i=lessonId?cfg.ids.findIndex(id=>id===lessonId):-1;
 return <article className={styles.page}><div className={styles.actionRow}><Link href={'/'+locale+'/academy'}>{uk?'← До Академії':'← Academy'}</Link><Link href={'/'+locale+'/academy/verify'}>{uk?'Перевірити диплом':'Verify diploma'}</Link></div>
 <header className={styles.hero}><p className={styles.eyebrow}>GALAXIORA ACADEMY · {cfg.label}</p><h1>{cfg.title}</h1>{access==='allowed'&&<p>{uk?'5 уроків англійською · Іспит і диплом':'5 English lessons · Exam and diploma'}</p>}</header>
 {access==='loading'?<p role="status">{uk?'Перевіряємо доступ…':'Checking access…'}</p>:access==='guest'?<Link href={'/'+locale+'/account'}>{uk?'Увійти до Академії':'Sign in to the Academy'}</Link>:access!=='allowed'?shop?<p><Link href={'/'+locale+'/courses'}>{uk?'🔒 Відкрити цей рівень: програма й ціна':'🔒 Get this level: syllabus and price'}</Link></p>:<p role="status">{uk?'🔒 Курс поки закритий або недоступний.':'🔒 This course is not yet available.'}</p>:<AcademyStudentPanel course={course} lessonId={lessonId} canMark={i>=0} locale={locale} outline={cfg.ids.map((id,i)=>({id,title:uk?cfg.ukTitles[i]:cfg.titles[i]}))}
 frame={lessonId&&i>=0?{title:'OpenMAIC — '+cfg.titles[i],src:API+'/private/lesson/'+encodeURIComponent(lessonId)+query,tracked:true}:undefined}
 future={course==='integrated-v'?null:<><h2>{uk?'Наступні рівні':'Next levels'}</h2><ol>{course==='beginner-ii'&&<AcademyPrivateEntry locale={locale} course="practitioner-iii"/>}{course!=='timing-iv'&&<AcademyPrivateEntry locale={locale} course="timing-iv"/>}<AcademyPrivateEntry locale={locale} course="integrated-v"/></ol></>}
 resources={<><div className={styles.actions}><a href={API+'/private/guide'+query}>{course==='integrated-v'?(uk?'Покрокова методичка (PDF, EN та UK)':'Download Level V Reference Guide (EN + UK, PDF)'):uk?'Завантажити довідник Level '+cfg.level+' (EN, PDF)':'Download Level '+cfg.level+' Reference Guide (EN, PDF)'}</a><Link href={'/'+locale+'/astrology/jyotish'}>{uk?'Відкрити натальну карту':'Open birth chart calculator'}</Link></div>{transcript?<details className={styles.transcript} lang="en"><summary>Read the full lesson transcript</summary>{transcript.map((s,i)=><section key={i}><h3>{i+1}. {s.title}</h3>{s.paragraphs.map((p,j)=><p key={j}>{p}</p>)}</section>)}</details>:transcriptFailed?<p role="status">Transcript unavailable.</p>:null}</>}>
 {i>=0?<><p className={styles.eyebrow}>LESSON {String(i+1).padStart(2,'0')} · ENGLISH</p><h2 lang="en">{cfg.titles[i]}</h2></>:<><h2>{uk?'Програма рівня '+cfg.level:'Level '+cfg.level+' syllabus'}</h2><p>{course==='integrated-v'?(uk?'П’ять уроків, покрокова методичка й фінальний іспит у форматі консультації.':'Five lessons, a step-by-step guide and a final consultation exam.'):uk?'П’ять уроків, практичні тести та фінальний іспит.':'Five lessons, practice quizzes and a final assessment.'}</p></>}
 </AcademyStudentPanel>}
 </article>;
}
