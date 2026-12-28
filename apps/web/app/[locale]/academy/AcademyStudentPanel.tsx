'use client';
import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {courseLessonIds,lessonHref,resumeLesson,nextLesson,parsePlayerProgress,type CourseSlug,type LearningState,type ProgressEvent} from '../../../lib/academy-learning';
import styles from './Academy.module.css';
import {emitAcademyMetric} from '../../../lib/first-party-analytics';
const lessonMetrics={'your-first-birth-chart':'academy_lesson_01','signs-and-grahas':'academy_lesson_02','lagna-and-houses':'academy_lesson_03','moon-and-nakshatras':'academy_lesson_04','first-chart-reading':'academy_lesson_05'} as const;
export function AcademyInterest({locale}:{locale:string}){const [clicked,setClicked]=useState(false);return <div><button type="button" disabled={clicked} onClick={()=>{emitAcademyMetric('academy_next_level_interest');setClicked(true);}}>{clicked?(locale==='uk'?'Дякуємо за інтерес!':'Thank you for your interest!'):(locale==='uk'?'Мене цікавлять наступні рівні':'I’m interested in future levels')}</button></div>;}

const levelNumber:Record<CourseSlug,string>={'beginner-i':'I','beginner-ii':'II','practitioner-iii':'III','timing-iv':'IV','integrated-v':'V'};
type Certificate={kind?:'diploma'|'certificate';id:string;displayName:string;deliveryEmail:string;issuedAt:string;revokedAt:string|null;deliveryState:string;publicName:boolean};
type State={email:string;enrollment:null|{completed:string[];lastLesson:string|null;learningState?:LearningState;passedAt:string|null;certificate:Certificate|null}};
type Exam={attemptId:string;version:string;questions:{id:string;prompt:string;options:{id:string;text:string}[];case?:{id:string;title:string;context:string;step:number}}[]};
type ExamItem=Exam['questions'][number];
function groupExam(questions:ExamItem[]){const groups:{key:string;context?:ExamItem['case'];items:{q:ExamItem;i:number}[]}[]=[];questions.forEach((q,i)=>{const previous=groups.at(-1);if(q.case&&previous?.context?.id===q.case.id)previous.items.push({q,i});else groups.push({key:q.id,context:q.case,items:[{q,i}]});});return groups;}
type Grade={correct:number;total:number;percent:number;passed:boolean};
const API='/api/v1/academy';
async function api<T>(path:string,data?:object,course:CourseSlug='beginner-i'):Promise<T>{
 const r=await fetch(API+path+(course==='beginner-i'?'':'?course='+course),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(data===undefined?15000:45000),...(data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});
 if(!r.ok){if(r.status===401)throw new Error('SIGN_IN_REQUIRED');if(course!=='beginner-i'&&[403,404,503].includes(r.status))throw new Error('COURSE_ACCESS_DENIED');const err=await r.json().catch(()=>null);throw new Error(typeof err?.message==='string'?err.message:'Academy request failed. Please try again.');}
 return r.json() as Promise<T>;
}
type Frame={title:string;src?:string;srcDoc?:string;tracked:boolean};
type CourseProps={course?:CourseSlug;lessonId?:string;canMark:boolean;locale:'en'|'uk';outline:{id:string;title:string}[];frame?:Frame;children:ReactNode;future:ReactNode;resources:ReactNode};
type ProgressResponse={completed:string[];lastLesson:string;learningState:LearningState};
export function AcademyStudentPanel({course='beginner-i',lessonId,canMark,locale,outline,frame,children,future,resources}:CourseProps){
 const isV=course==='integrated-v',isIV=course==='timing-iv';
 const isIII=course==='practitioner-iii',isII=course==='beginner-ii',isPrivate=course!=='beginner-i',ids=courseLessonIds(course),level=isV?'Practitioner V':isIV?'Practitioner IV':isIII?'Practitioner III':isII?'Beginner II':'Beginner I',courseTitle=isV?'Integrated Jyotish Practice':isIV?'Timing & Predictive Techniques':isIII?'Planetary Yogas & Divisional Chart Practice':isII?'Planetary Strength & Chart Interpretation':'Foundations of Vedic Astrology';
 const courseApi=<T,>(path:string,data?:object)=>api<T>(path,data,course);
 const href=(id:string)=>lessonHref(locale,id,course);
 const metric=(event:Parameters<typeof emitAcademyMetric>[0])=>{if(!isPrivate)emitAcademyMetric(event);};
 const uk=locale==='uk',router=useRouter(),tr=(u:string,e:string)=>uk?u:e;
 const [state,setState]=useState<State|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [exam,setExam]=useState<Exam|null>(null),[answers,setAnswers]=useState<Record<string,string>>({}),[grade,setGrade]=useState<Grade|null>(null);
 const [displayName,setDisplayName]=useState(''),[email,setEmail]=useState(''),[publicName,setPublicName]=useState(false),[challenge,setChallenge]=useState(''),[code,setCode]=useState('');
 const [ready,setReady]=useState(false),[bridgeSeen,setBridgeSeen]=useState(false),[initialScene,setInitialScene]=useState(1),[viewScene,setViewScene]=useState(1),[saveStatus,setSaveStatus]=useState<'idle'|'saving'|'saved'|'error'>('idle');
 const frameRef=useRef<HTMLIFrameElement>(null),stateRef=useRef<State|null>(null),queue=useRef<Promise<unknown>>(Promise.resolve()),lastEvent=useRef<ProgressEvent|null>(null),pendingPractice=useRef<ProgressEvent|null>(null),completionRef=useRef<HTMLElement>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),lastVisit=useRef(false),writeCount=useRef(0),alive=useRef(true),manualBusy=useRef(false);
 const e=state?.enrollment,cert=e?.certificate,completed=e?.completed||[],idx=lessonId?ids.findIndex(id=>id===lessonId):-1,currentDone=!!lessonId&&completed.includes(lessonId),next=lessonId?nextLesson(completed,lessonId,course):null;
 const allDone=ids.every(id=>completed.includes(id)),resume=resumeLesson(completed,e?.lastLesson||null,course),practice=lessonId?e?.learningState?.[lessonId]?.practice:undefined;
 function updateState(s:State){stateRef.current=s;setState(s);setEmail(old=>old||s.email);}
 async function load(){const s=await courseApi<State>('/state');if(alive.current)updateState(s);return s;}
 function cancelTimer(){if(timer.current){clearTimeout(timer.current);timer.current=null;}}
 function saveProgress(data:{complete:boolean;scene?:number;practice?:ProgressEvent['practice']}){
  if(!lessonId||!canMark)return Promise.reject(Error('Lesson unavailable'));
  const lesson=lessonId;writeCount.current++;if(alive.current)setSaveStatus('saving');
  const task=queue.current.then(async()=>{
   const p=await courseApi<ProgressResponse>('/progress/'+encodeURIComponent(lesson),data);
   const current=stateRef.current;if(current?.enrollment&&alive.current){const was=current.enrollment.completed.includes(lesson);updateState({...current,enrollment:{...current.enrollment,...p}});if(!was&&p.completed.includes(lesson)){const lessonMetric=lessonMetrics[lesson as keyof typeof lessonMetrics];if(lessonMetric)metric(lessonMetric);}}
   return p;
  });
  queue.current=task.catch(()=>{});
  void task.then(()=>{if(--writeCount.current===0&&alive.current)setSaveStatus(pendingPractice.current?'error':'saved');},()=>{--writeCount.current;if(alive.current)setSaveStatus('error');});
  return task;
 }
 function sendEvent(event:ProgressEvent){const {action,...data}=event;if(data.practice&&(!pendingPractice.current?.practice||data.practice.correct>=pendingPractice.current.practice.correct))pendingPractice.current=event;return saveProgress({complete:false,...data}).then(result=>{const pending=pendingPractice.current?.practice,saved=lessonId?result.learningState?.[lessonId]?.practice:undefined;if(pending&&saved&&saved.correct>=pending.correct){pendingPractice.current=null;if(alive.current&&writeCount.current===0)setSaveStatus('saved');}return result;});}
 function focusCompletion(){const focus=()=>{completionRef.current?.focus({preventScroll:true});completionRef.current?.scrollIntoView({behavior:'smooth',block:'start'});};if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{}).then(focus);else focus();}
 useEffect(()=>{alive.current=true;let active=true;
  courseApi<State>('/state').then(s=>{if(active){const scene=lessonId?s.enrollment?.learningState?.[lessonId]?.scene||1:1;setInitialScene(scene);setViewScene(scene);updateState(s);}}).catch(err=>{if(active)setError(err instanceof Error?err.message:'Request failed');}).finally(()=>{if(active)setReady(true);});
  return()=>{active=false;alive.current=false;cancelTimer();};
 },[lessonId]);
 useEffect(()=>{
  if(!frame?.tracked||!lessonId)return;
  const receive=(event:MessageEvent)=>{
   if(!frameRef.current||event.source!==frameRef.current.contentWindow||event.origin!=='null')return;
   const data=parsePlayerProgress(event.data,lessonId,course);if(!data)return;
   setBridgeSeen(true);setViewScene(data.scene);
   if(data.action==='continue'){focusCompletion();}
   const old=lastEvent.current;lastEvent.current=data;
   if(!stateRef.current?.enrollment||!canMark)return;
   if(old&&old.scene===data.scene&&old.practice?.correct===data.practice?.correct&&old.practice?.total===data.practice?.total&&!data.action)return;
   cancelTimer();if(data.practice){void sendEvent(data).catch(()=>{});}
   else{setSaveStatus('saving');timer.current=setTimeout(()=>{timer.current=null;void sendEvent(data).catch(()=>{});},250);}
  };
  window.addEventListener('message',receive);return()=>{window.removeEventListener('message',receive);cancelTimer();};
 },[lessonId,canMark,frame?.tracked]);
 useEffect(()=>{
  if(!ready||!lessonId||!canMark||!e||lastVisit.current)return;
  lastVisit.current=true;if(e.lastLesson!==lessonId&&!lastEvent.current)void saveProgress({complete:false}).catch(()=>{});
 },[ready,lessonId,canMark,e]);
 async function run(task:()=>Promise<void>){if(manualBusy.current)return;manualBusy.current=true;setBusy(true);setError('');setMessage('');try{await task();}catch(err){const msg=err instanceof Error?err.message:'Request failed';if(msg==='SIGN_IN_REQUIRED'||msg==='COURSE_ACCESS_DENIED'){stateRef.current=null;setState(null);}setError(msg);}finally{manualBusy.current=false;setBusy(false);}}
 async function enroll(){await courseApi('/enroll',{});metric('academy_enroll');await load();if(lastEvent.current&&lessonId&&canMark)await sendEvent(lastEvent.current);}
 async function startPrivate(){await enroll();if(!stateRef.current?.enrollment)throw Error('Enrollment unavailable');if(!lessonId)router.push(href(ids[0]));}
 async function retrySave(){const practiceToSave=pendingPractice.current;if(practiceToSave)await sendEvent(practiceToSave);if(lastEvent.current&&lastEvent.current!==practiceToSave)await sendEvent(lastEvent.current);else if(!practiceToSave)await saveProgress({complete:false});}
 function goAssessment(){const el=document.getElementById('academy-assessment');if(el){el.focus({preventScroll:true});el.scrollIntoView({behavior:'smooth',block:'start'});}}
 async function continueCourse(){
  if(!lessonId||!canMark||!stateRef.current?.enrollment)return;
  cancelTimer();if(pendingPractice.current)await sendEvent(pendingPractice.current);const data=lastEvent.current;const result=await saveProgress({complete:true,...(data?{scene:data.scene,...(data.practice?{practice:data.practice}:{})}:{})});
  const following=nextLesson(result.completed,lessonId,course);if(following)router.push(href(following));else goAssessment();
 }
 function personalize(ev:FormEvent<HTMLFormElement>){ev.preventDefault();void run(async()=>{
  if(!challenge){const result=await courseApi<{challengeId:string}>('/certificate/code',{email});setChallenge(result.challengeId);setMessage('Check your inbox for the six-digit verification code.');}
  else{await courseApi('/certificate/claim',{displayName,email,publicName,challengeId:challenge,code});metric('academy_certificate_issued');await load();setChallenge('');setCode('');setMessage('Your '+credential+' is ready.');}
 });}
 useEffect(()=>{if(ready&&e&&window.location.hash==='#academy-assessment')requestAnimationFrame(goAssessment);},[ready,!!e]);
 const credential=cert?.kind??'diploma',isCases=isV||isIV||isIII;
 const guide=isPrivate?API+'/private/guide?course='+course:'/'+locale+'/academy/notes';
 const groups=exam?groupExam(exam.questions):[];
 const resumeHref=href(resume)+(allDone?'#academy-assessment':'');
 const signIn=error==='SIGN_IN_REQUIRED';
 const actionLabel=currentDone?(next?tr('Наступний незавершений урок →','Next unfinished lesson →'):tr('Перейти до іспиту та диплома →','Go to exam and diploma →')):(next?tr('Завершити урок і продовжити →','Finish lesson and continue →'):tr('Завершити урок і перейти до іспиту →','Finish lesson and go to exam →'));
 const accountAction=signIn?<Link className={styles.startLink} href={'/'+locale+'/account'}>{tr('Увійти, щоб зберігати прогрес','Sign in to save progress and earn your diploma.')}</Link>:!ready?<p role="status">{tr('Завантажуємо прогрес…','Loading your progress…')}</p>:!state?<button type="button" disabled={busy} onClick={()=>void run(async()=>{await load();})}>{tr('Повторити завантаження прогресу','Retry loading progress')}</button>:!e?<button type="button" disabled={busy} onClick={()=>void run(isPrivate?startPrivate:enroll)}>{isPrivate?tr('Почати навчання','Start learning'):tr('Записатися безкоштовно','Enroll for free')}</button>:null;
 return <section className={styles.courseWorkspace} data-academy-ux="course-actions-v2" aria-label={tr('Мій прогрес Академії','My Academy progress')}>
  <section className={styles.progressHeader} aria-label={tr('Прогрес курсу','Course progress')}>
   <div className={styles.progressHeading}><h2>{tr('Мій прогрес навчання','My learning progress')}</h2>{e&&<strong>{tr('Завершено уроків','Lessons completed')}: {completed.length} / 5 · {completed.length*20}%</strong>}</div>
   {e?<><progress aria-label={tr('Прогрес курсу','Course progress')} max={5} value={completed.length}/><div className={styles.actionRow}><span>{allDone?tr('Усі уроки завершено.','All lessons complete.'):tr('Прогрес зберігається в обліковому записі.','Progress is saved in your account.')}</span>{(!lessonId||allDone)&&<Link className={styles.startLink} href={resumeHref}>{allDone?(tr('Іспит та диплом','Exam and diploma')):tr('Продовжити навчання','Resume learning')}</Link>}</div></>:<><p>{isV?tr('Почни навчання, щоб зберігати прогрес.','Start learning to save your progress.'):isIV?tr('Заверши п’ять уроків і склади іспит, щоб отримати диплом Академії.','Complete the five lessons and pass the final exam to earn your Academy diploma.'):isPrivate?tr('Почни навчання — прогрес і диплом зберігатимуться в обліковому записі.','Start learning to save your progress and earn your diploma.'):tr('Після входу й запису на курс зможеш зберігати уроки та отримати диплом.','Sign in and enroll to save lessons and earn your diploma.')}</p><div className={styles.actionRow}>{accountAction}{!isPrivate&&!lessonId&&<Link href={href(ids[0])}>{tr('Переглянути перший урок','Explore first lesson')}</Link>}</div></>}
  </section>
  <div className={styles.layout}>
   <nav className={styles.syllabus} aria-label={tr('Програма курсу','Course outline')}><h2>{tr('Програма курсу','Course outline')}</h2><ol>{outline.map((item,i)=>{const done=completed.includes(item.id),record=e?.learningState?.[item.id],score=record?.practice,active=lessonId===item.id;return <li key={item.id} className={active?styles.activeLesson:undefined}><span aria-hidden="true">{done?'✓':String(i+1).padStart(2,'0')}</span><div><Link href={href(item.id)} aria-current={active?'page':undefined}>{item.title}</Link><small className={done?styles.completedLabel:undefined}>{done?tr('Завершено','Completed'):record||active?tr('У процесі','In progress'):tr('Не розпочато','Not started')}{score?' · '+tr('Тест','Quiz')+' '+score.correct+'/'+score.total:''}</small>{active&&<small>{tr('Поточний урок','Current lesson')}</small>}</div></li>})}</ol>{future}</nav>
   <section className={styles.lesson}>{children}
    {frame&&lessonId&&<>
     <div className={styles.lessonTop}><strong>{tr('Урок','Lesson')} {idx+1} / 5</strong>{frame.tracked&&<span>{tr('Слайд','Slide')} {viewScene} / 11</span>}{currentDone&&<span className={styles.completedLabel}>✓ {tr('Завершено','Completed')}</span>}</div>
     {frame.tracked&&<progress className={styles.slideProgress} aria-label={tr('Позиція в уроці','Position in lesson')} max={11} value={viewScene}/>}
     {practice&&<p className={styles.completedLabel}>{tr('Тест уже збережено:','Practice already saved:')} {practice.correct}/{practice.total}. {tr('Повторне проходження не потрібне для збереженого результату.','No need to repeat it to retain the saved result.')}</p>}
     <p className={styles.lessonInstruction}>{tr('Переглянь презентацію та виконай Knowledge check на останньому слайді. Потім скористайся кнопкою під плеєром, щоб перейти далі.','Study the presentation and submit the Knowledge check on the last slide. Then use the button below the player to continue.')}</p>
     {ready&&(!isPrivate||state)?<iframe ref={frameRef} title={frame.title} className={styles.player} sandbox="allow-scripts" referrerPolicy="no-referrer" allowFullScreen {...(frame.src?{src:frame.src+(initialScene>1?'#scene-'+initialScene:'')}:{srcDoc:frame.srcDoc})}/>:<div className={styles.playerPlaceholder} role="status">{tr('Відновлюємо урок…','Restoring lesson…')}</div>}
     <section ref={completionRef} tabIndex={-1} className={styles.completionCard} aria-label={tr('Завершення уроку','Finish lesson')}>
      <h3>{tr('Наступний крок','Next step')}</h3>
      {practice&&<p className={styles.completedLabel}>{tr('Збережений найкращий результат тесту','Best saved practice score')}: {practice.correct}/{practice.total} ({Math.round(practice.correct/practice.total*100)}%)</p>}
      {frame.tracked&&bridgeSeen?<p>{tr('Після відправлення тесту його результат зберігається автоматично. Рекомендований бал — 80%; можна повторити тест або підтвердити завершення вручну.','After submitting the quiz, its result is saved automatically. The recommended score is 80%; retry or confirm completion manually.')}</p>:<p>{tr('Автоматичний зв’язок із плеєром ще не підтверджено. Після тесту можна підтвердити завершення вручну.','Automatic player reporting is not confirmed. You can confirm completion manually after the practice quiz.')}</p>}
      {e?<><p className={styles.saveStatus} role="status">{saveStatus==='saving'?tr('Зберігаємо…','Saving…'):saveStatus==='error'?tr('Не вдалося зберегти. Не закривай сторінку; повтори.','Could not save. Keep this page open and retry.'):saveStatus==='saved'?tr('✓ Прогрес збережено','✓ Progress saved'):currentDone?tr('✓ Урок збережено','✓ Lesson saved'):tr('Після завершення натисни кнопку нижче.','After finishing, use the button below.')}</p>{saveStatus==='error'&&<button type="button" disabled={busy} onClick={()=>void run(retrySave)}>{tr('Повторити збереження','Retry saving')}</button>}<button className={styles.primaryContinue} type="button" disabled={busy||!canMark||saveStatus==='saving'} onClick={()=>void run(continueCourse)}>{actionLabel}</button><p className={styles.small}>{isV?tr('Після п’яти уроків відкрий методичку й розпочни консультацію.','After five lessons, open the guide and take the consultation exam.'):tr('Натискання підтверджує завершення уроку. Практичний тест не замінює фінальний іспит.','The button confirms lesson completion. The practice quiz does not replace the final assessment.')}</p></>:isPrivate?<p>{tr('Щоб зберегти результат, натисни «Почати навчання» у блоці прогресу вище.','To save your result, select Start learning in the progress panel above.')}</p>:<div className={styles.actionRow}>{accountAction}</div>}
      {error&&!signIn&&<p className={styles.errorBanner} role="alert">{error}</p>}
      {idx>0&&<Link href={href(ids[idx-1])}>{tr('← Попередній урок','← Previous lesson')}</Link>}
     </section>
    </>}
    {resources}
   </section>
  </div>
  {e&&<section id="academy-assessment"  tabIndex={-1} className={!e.passedAt?styles.studentPanel+' '+styles.timingExam:styles.studentPanel} aria-label={tr('Фінальний іспит і диплом','Final assessment and diploma')}>
   <p>{e.passedAt?tr('Іспит складено.','Final exam passed.'):allDone?tr('Усі п’ять уроків завершено — фінальний іспит доступний.','All five lessons complete — final assessment is available.'):tr('Для доступу до фінального іспиту заверши всі п’ять уроків.','Complete all five lessons to unlock the final assessment.')}</p>
   {!e.passedAt&&<><h3>{tr('Підсумковий іспит '+levelNumber[course]+' рівня','Level '+levelNumber[course]+' final exam')}</h3>
    <div className={styles.examBrief}>
     <p>{isV?tr('Перша самостійна консультація · 5 етапів · 25 запитань · для складання потрібно 20 правильних відповідей','Your first independent consultation · 5 stages · 25 questions · 20 correct answers to pass'):isCases?tr('5 практичних ситуацій · 25 запитань · прохідний бал 20 із 25 (80%)','5 case studies · 25 questions · 20 correct answers to pass (80%)'):tr('5 тем · 25 запитань · прохідний бал 20 із 25 (80%)','5 topics · 25 questions · 20 correct answers to pass (80%)')}</p>
     <p>{tr('Обери одну відповідь на кожне запитання. Можна користуватися методичкою й готовими таблицями.','Choose one answer per question. You can use the study guide and the supplied tables.')}</p>
     {isV?<p>{tr('Мая готує альбом учнів. Проведи консультацію від першого запитання до вибору макета. Усі розрахунки вже є в описах етапів.','Maya is editing her students’ booklet. Guide her from the opening question to the print decision. Each stage includes the data you need.')}</p>:isCases&&<p>{tr('У кожній ситуації є п’ять кроків. За кожну відповідь отримуєш бал окремо.','Each case has five ordered steps. Each answer is scored independently.')}</p>}
     <p>{tr('На спробу є 60 хвилин. Доступно до п’яти спроб на добу за UTC. Оновлення сторінки очистить вибрані відповіді.','You have 60 minutes per attempt and up to five attempts per UTC day. Reloading the page clears your selections.')}</p>
     <a className={styles.studyLink} href={guide} target="_blank" rel="noopener">{isV?tr('Методичка до консультації (PDF) · українською зі с. 21 · конспекти зі с. 41','Consultation guide (PDF) · English pp. 1–20 · lesson notes from p. 41'):tr('Методичка до іспиту та довідник 16 карт (PDF)','Exam study guide and 16-chart directory (PDF)')}</a>
    </div>
    {!exam?<button disabled={busy||!allDone} onClick={()=>void run(async()=>{setExam(await courseApi<Exam>('/exam/start',{}));setAnswers({});setGrade(null);})}>{allDone?'Start final exam':'Complete all five lessons first'}</button>:<form onSubmit={ev=>{ev.preventDefault();void run(async()=>{const g=await courseApi<Grade>('/exam/submit',{attemptId:exam.attemptId,answers:exam.questions.map(q=>({id:q.id,option:answers[q.id]}))});setGrade(g);metric(g.passed?'academy_exam_pass':'academy_exam_fail');setExam(null);await load();});}}>
     <p>{Object.keys(answers).length} / {exam.questions.length} answered<progress aria-hidden="true" value={Object.keys(answers).length} max={exam.questions.length}/></p>
     {isCases&&<nav className={styles.caseLinks} aria-label={tr('Перейти до ситуації','Jump to a case')}>
      {groups.map(({items,key},index)=>{
       const count=items.filter(({q})=>answers[q.id]).length;
       return <a key={key} href={'#case-heading-'+index} data-complete={count===items.length}>{isV?tr('Етап','Stage'):tr('Кейс','Case')} {index+1} <span>{count}/{items.length}</span></a>;
      })}
     </nav>}
     {groups.map((group,index)=>{
      const fields=group.items.map(({q,i})=><fieldset key={q.id} data-case-id={q.case?.id} data-case-step={q.case?.step}><legend>{i+1}. {q.prompt}</legend>{q.options.map(o=><label className={styles.choice} key={o.id}><input type="radio" name={q.id} value={o.id} checked={answers[q.id]===o.id} onChange={()=>setAnswers(old=>({...old,[q.id]:o.id}))}/><span>{o.text}</span></label>)}</fieldset>);
      return group.context?<section key={group.key} className={styles.examCase} data-exam-case={group.context.id} aria-labelledby={'case-heading-'+index}><header className={styles.caseHeader}><p className={styles.eyebrow}>{isV?'Stage':'Case'} {index+1} / 5</p><h4 tabIndex={-1} id={'case-heading-'+index}>{group.context.title}</h4><p>{group.context.context}</p></header>{fields}</section>:<div key={group.key}>{fields}</div>;
     })}
     {isV&&<section className={styles.consultationNote} aria-labelledby="v-note-title">
      <h4 id="v-note-title">{tr('Три речення для Маї','Three sentences for Maya')}</h4>
      <p>{tr('Чернетка за бажанням. Оцінюються тільки 25 відповідей. Текст залишається у вкладці та зникає після надсилання іспиту або оновлення сторінки.','Optional draft. Only the 25 choices are graded. Your text stays in this tab and clears on submission or reload.')}</p>
      {[
       tr('1. Спільна ознака в обох картах та її можливе значення','1. One shared observation and its possible meaning'),
       tr('2. Що залежить від хвилини народження','2. What depends on the recorded birth minute'),
       tr('3. Відкрите запитання до Маї','3. An open question for Maya')
      ].map(label=><label key={label}>{label}<textarea rows={2} maxLength={900} autoComplete="off" spellCheck={false}/></label>)}
     </section>}
     {Object.keys(answers).length<exam.questions.length&&<button type="button" onClick={()=>{
      const i=exam.questions.findIndex(q=>!answers[q.id]);
      document.querySelectorAll('#academy-assessment fieldset')[i]?.querySelector('input')?.focus();
     }}>{tr('До першого запитання без відповіді','Go to first unanswered question')}</button>}
     <button type="submit" disabled={busy||Object.keys(answers).length!==exam.questions.length}>Submit final assessment</button>
    </form>}
   </>}
   {grade&&<p role="status">{grade.passed?'Passed!':'Not yet passed. Review your lessons and try again.'} {grade.correct}/{grade.total} ({grade.percent}%).</p>}
   {e.passedAt&&<section className={styles.certPanel}><h3>Congratulations, graduate!</h3>
    {!cert?<><p>You have passed the official {level} assessment. Personalize your {credential}.</p><form onSubmit={personalize}>
     <label>Full name as it should appear on your {credential}<input autoComplete="name" maxLength={100} required value={displayName} onChange={ev=>setDisplayName(ev.target.value)}/></label>
     <label>Email address<input type="email" autoComplete="email" maxLength={150} required value={email} onChange={ev=>{setEmail(ev.target.value);setChallenge('');setCode('');}}/></label>
     <label className={styles.choice}><input type="checkbox" checked={publicName} onChange={ev=>setPublicName(ev.target.checked)}/><span>Allow my name to appear on the public {credential} verification page.</span></label>
     <div className={styles.certificatePreview} lang="en"><small>GALAXIORA ACADEMY　·　LEVEL {levelNumber[course]}</small><h4>Diploma of Completion</h4><em>Vedic Astrology · Jyotish</em><strong>{displayName.trim()||'Your name'}</strong><p>has attained Level {levelNumber[course]} in Vedic Astrology at Galaxiora Academy</p><p>{courseTitle}</p><small>PREVIEW　·　SAMPLE</small></div>
     {challenge&&<label>Email verification code<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={ev=>setCode(ev.target.value)}/></label>}
     <div className={styles.actionRow}><button disabled={busy} type="submit">{challenge?'Verify email & issue '+credential:'Send verification code'}</button>{challenge&&<button type="button" disabled={busy} onClick={()=>void run(async()=>{const result=await courseApi<{challengeId:string}>('/certificate/code',{email});setChallenge(result.challengeId);setCode('');setMessage('A new code was requested.');})}>Request new code</button>}</div>
    </form></>:<><p>{cert.displayName} · {level}</p><p>{credential==='diploma'?'Diploma':'Certificate'} number: <strong className={styles.breakWord}>{cert.id}</strong></p><p>{cert.revokedAt?'Revoked':cert.deliveryState==='accepted'?'Email accepted by the mail provider. Check your inbox.':'Your PDF is available even if email delivery has not succeeded.'}</p>{!cert.revokedAt&&<div className={styles.actionRow}><a href={API+'/certificate/pdf'+(isPrivate?'?course='+course:'')}>Download {credential} (PDF)</a><Link href={'/'+locale+'/academy/verify?number='+encodeURIComponent(cert.id)}>Verify {credential}</Link>{cert.deliveryState!=='accepted'&&<button disabled={busy} onClick={()=>void run(async()=>{await courseApi('/certificate/send',{});await load();})}>Retry email delivery</button>}</div>}</>}
    <Link href={'/'+locale+'/account'}>{tr('Мої курси й документи','My courses and credentials')}</Link>
   </section>}
  </section>}
  {message&&<p role="status">{message}</p>}{error&&!signIn&&<p className={styles.errorBanner} role="alert">{error}</p>}
 </section>;
}
function AccountCourse({locale,course}:{locale:string;course:CourseSlug}){
 const [state,setState]=useState<State|null>(null);
 useEffect(()=>{let active=true;api<State>('/state',undefined,course).then(s=>{if(active)setState(s);}).catch(()=>{});return()=>{active=false;};},[course]);
 const e=state?.enrollment,uk=locale==='uk';if(!e)return null;
 const diploma=e.certificate?.kind!=='certificate',done=courseLessonIds(course).every(id=>e.completed.includes(id));
 const href=lessonHref(locale,resumeLesson(e.completed,e.lastLesson,course),course)+(done?'#academy-assessment':'');
 return <section className={styles.studentPanel}>
  <h2>Galaxiora Academy{' · Level '+levelNumber[course]}</h2>
  <p>{uk?'Уроків завершено':'Lessons completed'}: {e.completed.length}/5</p><progress max={5} value={e.completed.length}/>
  <p>{e.passedAt?(uk?'Іспит складено':'Final exam passed'):(uk?'Навчання триває':'Learning in progress')}</p>
  <Link href={href}>{diploma&&done?(uk?'Іспит та диплом':'Exam and diploma'):(uk?'Продовжити навчання':'Resume learning')}</Link>
  {e.certificate&&!e.certificate.revokedAt&&<p><a href={API+'/certificate/pdf'+(course==='beginner-i'?'':'?course='+course)}>{diploma?(uk?'Завантажити диплом':'Download diploma'):(uk?'Завантажити сертифікат':'Download certificate')}</a></p>}
 </section>;
}
export function AcademyAccountProgress({locale}:{locale:string}){
 return <><AccountCourse locale={locale} course="beginner-i"/><AccountCourse locale={locale} course="beginner-ii"/><AccountCourse locale={locale} course="practitioner-iii"/><AccountCourse locale={locale} course="timing-iv"/><AccountCourse locale={locale} course="integrated-v"/></>;
}
