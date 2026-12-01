'use client';
import {useEffect,useRef,useState} from 'react';
import {resolveAuraReading,dayCount,localDay,biorhythms,ALGORITHM_VERSION,type AuraColor,type AuraReading} from '../../../lib/aura/core';
import {createRenderer,loadEngines,prepareEngines,claimEngines,disposePreparedEngines} from './engine';
import styles from './Aura.module.css';
import BiorhythmChart from './BiorhythmChart';
import AuraReport from './AuraReport';
import {createBreathAudio,hasBreathVoice} from './breath-audio';
import {beginOriginalScan} from './original-scan';
import {selectBirthDate,validBirthDate} from '../../../lib/aura/birth-profile';
type Locale='uk'|'en';
const meanings:Record<AuraColor,[string,string,string,string]>={
 '#a855f7':['Фіолетовий','Violet','Символ інтуїції, споглядання та духовного пошуку.','A symbol of intuition, contemplation and spiritual exploration.'],
 '#ec4899':['Рожевий','Pink','Символ любові, радості та співчуття.','A symbol of love, joy and compassion.'],
 '#34d399':['Зелений','Green','Символ гармонії, відновлення та рівноваги.','A symbol of harmony, renewal and balance.'],
 '#fef08a':['Золотий','Gold','Символ ясності, навчання та оптимізму.','A symbol of clarity, learning and optimism.'],
 '#3b82f6':['Синій','Blue','Символ спокою та внутрішньої тиші.','A symbol of peace and inner stillness.'],
 '#ef4444':['Червоний','Red','Символ сили, життєвості та рішучості.','A symbol of strength, vitality and determination.'],
 '#451a03':['Коричневий','Brown','Символ стабільності та заземлення.','A symbol of stability and grounding.']
};
const attribution='Based on the original Aura Reader concept by Javier Scavino · El Holístico, Argentina';
export default function AuraExperience({locale}:{locale:Locale}){
 const uk=locale==='uk',t=(u:string,e:string)=>uk?u:e;
 const [today,setToday]=useState(''),[birthSource,setBirthSource]=useState(''),[videoReady,setVideoReady]=useState(false),[segReady,setSegReady]=useState(false),[modelState,setModelState]=useState<'loading'|'ready'|'error'>('loading');
 const birthEdited=useRef(false);
 const previousReading=useRef<{birth:string;day:string;color:AuraColor}|null>(null);
 const [birth,setBirth]=useState(''),[phase,setPhase]=useState<'idle'|'loading'|'scan'|'result'|'error'>('idle'),[error,setError]=useState(''),[elapsed,setElapsed]=useState(0);
 const [reportBirth,setReportBirth]=useState('');
 const [scanBio,setScanBio]=useState<number[]|null>(null),[audioEnabled,setAudioEnabled]=useState(false),[voiceAvailable,setVoiceAvailable]=useState(false);
 useEffect(()=>{if(!('speechSynthesis' in window))return;const update=()=>setVoiceAvailable(hasBreathVoice(locale));update();window.speechSynthesis.addEventListener('voiceschanged',update);return()=>window.speechSynthesis.removeEventListener('voiceschanged',update);},[locale]);
 const [result,setResult]=useState<AuraReading|null>(null),[bio,setBio]=useState<number[]|null>(null),[days,setDays]=useState(0),[readingDay,setReadingDay]=useState(''),[scanStats,setScanStats]=useState<{frames:number;durationMs:number;cameraMs:number;modelsMs:number;totals:Record<string,number>}|null>(null),[portrait,setPortrait]=useState('');
 const video=useRef<HTMLVideoElement>(null),canvas=useRef<HTMLCanvasElement>(null),stop=useRef<(()=>void)|null>(null),generation=useRef(0),urlRef=useRef('');
 useEffect(()=>{
  let active=true;setToday(localDay());
  void prepareEngines().then(()=>{if(active)setModelState('ready');}).catch(()=>{if(active)setModelState('error');});
  let abort:AbortController|undefined;
  const refreshBirth=()=>{
   if(birthEdited.current)return;
   abort?.abort();const request=new AbortController();abort=request;
   void fetch('/api/v1/personal/profile',{credentials:'same-origin',cache:'no-store',signal:request.signal}).then(async r=>r.ok?await r.json():null).then(profile=>{
    if(!active||request.signal.aborted||birthEdited.current)return;
    const selected=selectBirthDate(profile,localDay());if(previousReading.current&&previousReading.current.birth!==selected?.date)previousReading.current=null;setBirth(selected?.date||'');setBirthSource(selected?.source||'');
   }).catch(()=>{});
  };
  refreshBirth();
  window.addEventListener('galaxiora:auth-changed',refreshBirth);
  return()=>{active=false;abort?.abort();window.removeEventListener('galaxiora:auth-changed',refreshBirth);disposePreparedEngines();};
 },[]);
 const clearPhoto=()=>{if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current='';setPortrait('');};
 const cancel=()=>{generation.current++;stop.current?.();stop.current=null;};
 useEffect(()=>{const end=()=>{generation.current++;stop.current?.();stop.current=null;};const hidden=()=>{if(document.hidden&&stop.current){end();setVideoReady(false);setSegReady(false);setPhase('idle');}};window.addEventListener('pagehide',end);document.addEventListener('visibilitychange',hidden);return()=>{window.removeEventListener('pagehide',end);document.removeEventListener('visibilitychange',hidden);end();if(urlRef.current)URL.revokeObjectURL(urlRef.current);};},[]);
 async function start(){
  cancel();clearPhoto();const oldCanvas=canvas.current;oldCanvas?.getContext('2d')?.clearRect(0,0,oldCanvas.width,oldCanvas.height);setResult(null);setBio(null);setError('');setElapsed(0);setVideoReady(false);setSegReady(false);setScanStats(null);setScanBio(null);
  const id=generation.current;const live=()=>id===generation.current;const requestAt=performance.now();let cameraMs=0,modelsMs=0;
  const today=localDay();let values:number[]|null=null,d=0;
  try{if(!validBirthDate(birth,today))throw Error('Invalid date');d=dayCount(birth,today);values=biorhythms(birth,today);setScanBio(values);}catch{setError(t('Некоректна дата народження.','Invalid birth date.'));setPhase('error');return;}
  if(!navigator.mediaDevices?.getUserMedia){setError(t('Камера недоступна. Потрібен HTTPS або localhost.','Camera unavailable. HTTPS or localhost required.'));setPhase('error');return;}
  setPhase('loading');
  const audio=audioEnabled?createBreathAudio(locale):null;
  let stream:MediaStream|undefined,engines:Awaited<ReturnType<typeof loadEngines>>|undefined,closing=false,scanStop:(()=>void)|undefined,scanOwnsSeg=false;
  const closeSeg=()=>{if(engines&&!closing){closing=true;void engines.seg.close().catch(()=>{});}};
  let abandoned=false;
  const cleanup=()=>{abandoned=true;audio?.close();scanStop?.();stream?.getTracks().forEach(x=>x.stop());if(stream&&video.current?.srcObject===stream)video.current.srcObject=null;if(!scanOwnsSeg)closeSeg();};
  stop.current=cleanup;
  const pending=claimEngines();void pending.then(e=>{engines=e;if((!live()||abandoned)&&!scanOwnsSeg)closeSeg();}).catch(()=>{});
  try{
   // Start the permission request from the user's click; never start a camera implicitly.
   try{stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720}},audio:false});}catch(err){if(!live())return;if(err instanceof DOMException&&['NotAllowedError','SecurityError'].includes(err.name))throw err;stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false});}
   if(!live()){stream.getTracks().forEach(x=>x.stop());return;}
   const v=video.current!,c=canvas.current!;v.srcObject=stream;await v.play();
   if(!live())return;setVideoReady(true);cameraMs=Math.round(performance.now()-requestAt);
   c.width=Math.min(v.videoWidth||640,1280);c.height=Math.max(1,Math.round(c.width*(v.videoHeight||360)/(v.videoWidth||640)));
   engines=await pending;modelsMs=Math.round(performance.now()-requestAt);if(live())setModelState('ready');if(!live()){closeSeg();return;}
   const renderer=createRenderer(c);
   audio?.start();setPhase('scan');
   scanStop=beginOriginalScan({video:v,engines,renderer,onFrame:()=>{if(live())setSegReady(true);},onProgress:seconds=>{if(live())setElapsed(seconds);},onSegIdle:closeSeg,onFinish:(observed,frameCount,ms)=>{
    if(!live())return;
    setScanStats({frames:frameCount,durationMs:ms,cameraMs,modelsMs,totals:observed.totals});
    const prior=previousReading.current;
    const selected=resolveAuraReading(observed,frameCount,prior?.birth===birth&&prior.day===today?prior.color:null);
    if(!selected||!renderer.ready){
     cleanup();setVideoReady(false);setSegReady(false);stop.current=null;
     setError(t('Потрібен ще один сеанс: розташуйте обличчя в центрі кадру при рівномірному освітленні та повторіть сканування.','Another scan is needed: center your face in even lighting and try again.'));
     setPhase('error');return;
    }
    previousReading.current={birth,day:today,color:selected.color};
    renderer.draw(selected.color);cleanup();
    c.toBlob(blob=>{if(!live())return;if(blob){const url=URL.createObjectURL(blob);urlRef.current=url;setPortrait(url);}renderer.clear();},'image/png');
    stop.current=null;setResult(selected);setBio(values);setDays(d);setReadingDay(today);setReportBirth(birth);setPhase('result');
   }});scanOwnsSeg=true;

  }catch{cleanup();if(live()){setVideoReady(false);setSegReady(false);stop.current=null;setError(t('Камера або моделі недоступні. Перевірте дозвіл та файли моделей.','Camera or models unavailable. Check permission and model files.'));setPhase('error');}}
 }
 function reset(){cancel();previousReading.current=null;clearPhoto();setError('');setScanStats(null);setScanBio(null);setVideoReady(false);setSegReady(false);setResult(null);setBio(null);setPhase('idle');const c=canvas.current;c?.getContext('2d')?.clearRect(0,0,c.width,c.height);}
 const dateValid=!!today&&validBirthDate(birth,today);
 const running=phase==='loading'||phase==='scan';
 const color=result?.color,meaning=color?meanings[color]:null;
 return <section className={styles.root} aria-label="GalaxiAura">
  <header className={styles.hero}><small>GALAXIORA · EL HOLÍSTICO</small><h1>GalaxiAura</h1><p>{t('Аура та біоритми','Aura & biorhythms')}</p><p className={styles.intro}>{t('Зробіть коротке сканування з дихальною практикою, отримайте кольоровий портрет і дослідіть свої чотири математичні цикли.','Take a short guided scan, receive a color portrait and explore your four mathematical cycles.')}</p></header>
  <div className={styles.workspace}>
   <div className={styles.formPanel}>
    <h2>{t('Ваш сеанс','Your session')}</h2>
    <form className={styles.form} onSubmit={e=>{e.preventDefault();if(dateValid&&!running)void start();}}>
     <label htmlFor="gaura-birth">{t('Дата народження','Date of birth')}</label>
     <input id="gaura-birth" type="date" required value={birth} max={today||undefined} disabled={running} onChange={e=>{birthEdited.current=true;previousReading.current=null;setBirthSource('');setBirth(e.target.value);}}/>
     {birthSource&&<p className={styles.source}>{birthSource==='primary'?t('✓ Підставлено з основної натальної карти','✓ Filled from your primary natal chart'):t('✓ Підставлено з єдиної збереженої карти','✓ Filled from your only saved chart')}</p>}
     <p className={styles.note}>{t('Дата потрібна для розрахунку біоритмів.','Birth date is required for biorhythms.')}</p>{voiceAvailable&&<label className={styles.audioOption}><input type="checkbox" checked={audioEnabled} disabled={running} onChange={e=>setAudioEnabled(e.target.checked)}/>{t('Голосовий супровід дихання','Guided breathing audio')}</label>}
     {running?<button type="button" className={styles.secondary} onClick={reset}>{t('Скасувати','Cancel')}</button>:<button type="submit" className={styles.primary} disabled={!dateValid}>{t(result?'Новий сеанс':'Почати сканування',result?'New session':'Start scan')}</button>}
    </form>
    <p className={styles.modelStatus} role="status">{modelState==='ready'?t('● Моделі готові','● Models ready'):modelState==='error'?t('Моделі буде повторно завантажено під час запуску','Models will be retried on start'):t('Підготовка моделей…','Preparing models…')}</p>
    <div className={styles.privacy}><strong>{t('Локальна обробка','Local processing')}</strong><p>{t('GalaxiAura поєднує комп’ютерний аналіз міміки, візуалізацію аури та біоритми за авторською методикою. Обробка відбувається на вашому пристрої — фото залишається у вас.','GalaxiAura combines facial-expression analysis, aura visualization and biorhythms using the original method. Processing takes place on your device — your photo stays with you.')}</p></div>
   </div>
   <div className={styles.scanner}>
    <div className={styles.stage} style={{'--aura':color||'#a855f7'} as React.CSSProperties}>
     <video ref={video} muted playsInline className={videoReady&&!segReady&&running?styles.liveVideo:styles.hiddenVideo}/>
     <canvas ref={canvas} className={segReady?styles.visibleCanvas:styles.hiddenCanvas} aria-label={t('Кольоровий портрет','Color portrait')}/>
     {portrait&&phase==='result'&&<img src={portrait} alt={t('Портрет аури','Aura portrait')}/>}
     {!videoReady&&!result&&<div className={styles.orb} aria-hidden="true"><span>✧</span></div>}
     {phase==='scan'&&<div className={styles.radarOverlay} aria-hidden="true"><span/><i/></div>}{running&&<span className={styles.status} role="status">{phase==='loading'?(videoReady?t('Камера готова · завантажуємо моделі','Camera ready · loading models'):t('Підключаємо камеру…','Connecting camera…')):elapsed<2?t('Підготуйтесь','Get ready'):(Math.floor((elapsed-2)/2.5)%2===0?t('Вдих','Inhale'):t('Видих','Exhale'))+' · '+Math.floor(elapsed)+'/12'}</span>}
    </div>
    {phase==='scan'&&<><progress className={styles.progress} value={elapsed} max={12} aria-label={t('Прогрес сканування','Scan progress')}/><div className={styles.breathGuide}><span className={styles.breathRing} style={{transform:'scale('+(elapsed<2?.65: .65+.35*(Math.floor((elapsed-2)/2.5)%2===0?(elapsed-2)%2.5/2.5:1-(elapsed-2)%2.5/2.5))+')'}} aria-hidden="true"/><div><strong>{elapsed<2?t('Підготовка','Preparation'):Math.floor((elapsed-2)/2.5)%2===0?t('Вдих','Inhale'):t('Видих','Exhale')}</strong><p className={styles.note}>{t('Дихайте у комфортному темпі.','Breathe at a comfortable pace.')}</p></div></div>{scanBio&&<div className={styles.liveBio}>{scanBio.map((v,i)=><div key={i}><small>{(uk?['Фізичний','Емоційний','Інтелектуальний','Духовний']:['Physical','Emotional','Intellectual','Spiritual'])[i]}</small><strong style={{color:['#f87171','#38bdf8','#facc15','#c084fc'][i]}}>{v}%</strong></div>)}</div>}</>}
    {error&&<p className={styles.error} role="alert">{error}</p>}{phase==='error'&&scanStats&&<details className={styles.diagnostics}><summary>{t('Технічні дані сеансу','Session diagnostics')}</summary><p>{scanStats.frames} {t('кадрів','frames')} · {Object.entries(scanStats.totals).map(([k,v])=>k+': '+v.toFixed(2)).join(' · ')}</p></details>}
   </div>
  </div>
  {result&&<div className={styles.printMeta}><h2>{t('Персональний звіт GalaxiAura','Personal GalaxiAura report')}</h2><p>{t('Дата народження','Birth date')}: {reportBirth} · {t('Дата сеансу','Session date')}: {readingDay}</p><p>{result.method==='symbolic-random'?t('Метод вибору: випадковий резервний колір для споглядання.','Selection: random fallback contemplation color.'):result.method==='session-reuse'?t('Метод вибору: повтор попереднього кольору сеансу.','Selection: previous session color reused.'):t('Метод вибору: аналіз міміки.','Selection: facial-expression analysis.')}</p></div>}
  {meaning&&result&&<article className={styles.reading} style={{'--aura':result.color} as React.CSSProperties}><span className={styles.colorOrb} aria-hidden="true"/><div><small>{result.method==='expression'?t('Ваш колір аури','Your aura color'):t('Колір для споглядання','Color for contemplation')}</small><h2 style={{color:result.color==='#451a03'?'#d0a279':result.color}}>{meaning[uk?0:1]}</h2><p>{meaning[uk?2:3]}</p>{scanStats&&<details className={styles.diagnostics}><summary>{t('Технічні дані сеансу','Session diagnostics')}</summary><p>{t('Придатні кадри','Valid frames')}: {scanStats.frames} · {(scanStats.durationMs/1000).toFixed(1)} s · {result.method==='symbolic-random'?t('Випадковий резервний вибір','Random fallback'):result.method==='session-reuse'?t('Повтор попереднього кольору сеансу','Previous session color reused'):t('Аналіз міміки','Expression analysis')}</p><p>{t('Підключення камери','Camera ready')}: {(scanStats.cameraMs/1000).toFixed(1)} s · {t('Готовність моделей і камери','Models and camera ready')}: {(scanStats.modelsMs/1000).toFixed(1)} s</p><p>{Object.entries(scanStats.totals).map(([k,v])=>k+': '+v.toFixed(2)).join(' · ')}</p></details>}</div></article>}
  {bio&&<BiorhythmChart locale={locale} values={bio} days={days} today={readingDay} />}
  {result&&bio&&<AuraReport locale={locale} color={result.color} values={bio} days={days}/>}
  {result&&<div className={styles.actions}>{portrait&&<a className={styles.secondary} href={portrait} download="galaxiaura.png">{t('Зберегти портрет','Save portrait')}</a>}<button className={styles.primary} onClick={()=>window.print()}>{t('Зберегти PDF','Save PDF')}</button><button className={styles.secondary} onClick={reset}>{t('Очистити','Clear')}</button></div>}
  <footer className={styles.credit}><a href="https://aura.elholistico.com.ar/" target="_blank" rel="noreferrer">{uk?"За оригінальною концепцією Aura Reader — Javier Scavino · El Holístico, Аргентина":attribution}</a><small>{t('Методика: візуалізація аури за оцінками міміки; для нейтрального сеансу — випадково обраний або збережений попередній колір для споглядання. Біоритми — календарні цикли.','Method: aura visualization from facial-expression scores; neutral sessions use a randomly selected or previously retained contemplation color. Biorhythms are calendar cycles.')}</small><small>{ALGORITHM_VERSION}</small></footer>
 </section>;
}
