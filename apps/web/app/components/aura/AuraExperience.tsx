'use client';
import {useEffect,useRef,useState} from 'react';
import {chooseAura,PERIODS,cycle,dayCount,localDay,biorhythms,ALGORITHM_VERSION,type Frame,type AuraColor} from '../../../lib/aura/core';
import {createRenderer,loadEngines} from './engine';
import styles from './Aura.module.css';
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
// Original live animation order differs from the final fallback order.
const livePalette=['#a855f7','#34d399','#fef08a','#3b82f6','#ec4899','#ef4444','#451a03'] as const;
const chartColors=['#f87171','#38bdf8','#facc15','#c084fc'];
const attribution='Based on the original Aura Reader concept by Javier Scavino · El Holístico, Argentina';
export default function AuraExperience({locale}:{locale:Locale}){
 const uk=locale==='uk',t=(u:string,e:string)=>uk?u:e;
 const [birth,setBirth]=useState(''),[phase,setPhase]=useState<'idle'|'loading'|'scan'|'result'|'error'>('idle'),[error,setError]=useState(''),[elapsed,setElapsed]=useState(0),[range,setRange]=useState(7);
 const [result,setResult]=useState<ReturnType<typeof chooseAura>|null>(null),[bio,setBio]=useState<number[]|null>(null),[days,setDays]=useState(0),[portrait,setPortrait]=useState('');
 const video=useRef<HTMLVideoElement>(null),canvas=useRef<HTMLCanvasElement>(null),stop=useRef<(()=>void)|null>(null),generation=useRef(0),urlRef=useRef('');
 const clearPhoto=()=>{if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current='';setPortrait('');};
 const cancel=()=>{generation.current++;stop.current?.();stop.current=null;};
 useEffect(()=>{const end=()=>{generation.current++;stop.current?.();stop.current=null;};const hidden=()=>{if(document.hidden&&stop.current){end();setPhase('idle');}};window.addEventListener('pagehide',end);document.addEventListener('visibilitychange',hidden);return()=>{window.removeEventListener('pagehide',end);document.removeEventListener('visibilitychange',hidden);end();if(urlRef.current)URL.revokeObjectURL(urlRef.current);};},[]);
 async function start(){
  cancel();clearPhoto();setResult(null);setBio(null);setError('');setElapsed(0);
  const id=generation.current;const live=()=>id===generation.current;
  const today=localDay();let values:number[]|null=null,d=0;
  try{if(birth){d=dayCount(birth,today);values=biorhythms(birth,today);}}catch{setError(t('Некоректна дата народження.','Invalid birth date.'));setPhase('error');return;}
  if(!navigator.mediaDevices?.getUserMedia){setError(t('Камера недоступна. Потрібен HTTPS або localhost.','Camera unavailable. HTTPS or localhost required.'));setPhase('error');return;}
  setPhase('loading');
  let stream:MediaStream|undefined,engines:Awaited<ReturnType<typeof loadEngines>>|undefined,raf=0,busy=false,closing=false,segBusy=false;
  const closeSeg=()=>{if(engines&&!closing&&!segBusy){closing=true;void engines.seg.close().catch(()=>{});}};
  const cleanup=()=>{cancelAnimationFrame(raf);stream?.getTracks().forEach(x=>x.stop());if(video.current)video.current.srcObject=null;closeSeg();};
  stop.current=cleanup;
  try{
   // Start the permission request from the user's click; never start a camera implicitly.
   stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720}},audio:false});
   if(!live()){stream.getTracks().forEach(x=>x.stop());return;}
   const v=video.current!,c=canvas.current!;v.srcObject=stream;await v.play();
   if(!live())return;
   c.width=Math.min(v.videoWidth||640,960);c.height=Math.max(1,Math.round(c.width*(v.videoHeight||360)/(v.videoWidth||640)));
   engines=await loadEngines();if(!live()){closeSeg();return;}
   const {face,seg}=engines,renderer=createRenderer(c),frames:Frame[]=[];
   let startAt=performance.now(),lastFace=startAt,lastSeg=-Infinity,finished=false;
   seg.onResults(r=>{if(live()&&!finished){renderer.update(r);renderer.draw(livePalette[Math.floor((performance.now()-startAt)/500)%7]!);}});
   setPhase('scan');
   const loop=()=>{
    if(!live()||finished)return;
    const now=performance.now(),ms=now-startAt;setElapsed(Math.min(12,Math.floor(ms/1000)));
    if(ms>=12000&&!busy&&!segBusy||ms>=18000){
     finished=true;
     if(!frames.length||!renderer.ready){cleanup();stop.current=null;setError(t('Не отримано придатних кадрів. Спробуйте ще раз.','No usable frames. Please try again.'));setPhase('error');return;}
     const a=chooseAura(frames);renderer.draw(a.color);cleanup();
     c.toBlob(blob=>{if(!live())return;if(blob){const url=URL.createObjectURL(blob);urlRef.current=url;setPortrait(url);}renderer.clear();},'image/png');
     stop.current=null;setResult(a);setBio(values);setDays(d);setPhase('result');return;
    }
    if(ms<12000&&now-lastFace>=500&&!busy){lastFace=now;busy=true;void face.detectSingleFace(v,new face.TinyFaceDetectorOptions()).withFaceExpressions().then(x=>{if(live()&&!finished&&x?.expressions)frames.push({...x.expressions});}).catch(()=>{}).finally(()=>{busy=false;});}
    if(ms<12000&&now-lastSeg>=100&&!segBusy){lastSeg=now;segBusy=true;void seg.send({image:v}).catch(()=>{}).finally(()=>{segBusy=false;if(!live()||finished)closeSeg();});}
    raf=requestAnimationFrame(loop);
   };raf=requestAnimationFrame(loop);
  }catch{cleanup();if(live()){stop.current=null;setError(t('Камера або моделі недоступні. Перевірте дозвіл та файли моделей.','Camera or models unavailable. Check permission and model files.'));setPhase('error');}}
 }
 function reset(){cancel();clearPhoto();setResult(null);setBio(null);setPhase('idle');const c=canvas.current;c?.getContext('2d')?.clearRect(0,0,c.width,c.height);}
 const running=phase==='loading'||phase==='scan';
 const color=result?.color,meaning=color?meanings[color]:null;
 return <section className={styles.root} aria-label="GalaxiAura">
  <header><small>GALAXIORA / EL HOLÍSTICO</small><h1>GalaxiAura</h1><p>{t('Символічна візуалізація аури та біоритми','Symbolic aura visualization and biorhythms')}</p></header>
  <p className={styles.note}>{t('Камера використовується для силуету та класифікації міміки. Це символічна практика, не вимірювання енергетичного поля чи стану здоров’я. Фото не надсилається на сервер.','The camera is used for silhouette segmentation and facial-expression classification. This is a symbolic practice, not a measurement of an energy field or health. Your photo is not uploaded.')}</p>
  <div className={styles.controls}><label>{t('Дата народження для біоритмів (необов’язково)','Birth date for biorhythms (optional)')}<input type="date" value={birth} max={localDay()} disabled={running} onChange={e=>setBirth(e.target.value)}/></label>{running?<button onClick={reset}>{t('Скасувати','Cancel')}</button>:<button onClick={()=>void start()}>{t(result?'Новий сеанс':'Почати сканування',result?'New session':'Start scan')}</button>}</div>
  <video ref={video} muted playsInline className={styles.hiddenVideo}/>
  <div className={styles.stage} style={{'--aura':color||'#a855f7'} as React.CSSProperties}>
   <canvas ref={canvas} aria-label={t('Кольоровий портрет','Color portrait')}/>
   {portrait&&phase==='result'&&<img src={portrait} alt={t('Символічний портрет аури','Symbolic aura portrait')}/>}
   {phase==='idle'&&<span className={styles.orb} aria-hidden="true">✧</span>}
   {running&&<span className={styles.status} role="status">{phase==='loading'?t('Підготовка камери та моделей…','Preparing camera and models…'):elapsed<2?t('Підготуйтесь','Get ready'):(Math.floor((elapsed-2)/2.5)%2===0?t('Вдих','Inhale'):t('Видих','Exhale'))+' · '+elapsed+'/12'}</span>}
  </div>
  {error&&<p role="alert">{error}</p>}
  {meaning&&result&&<article className={styles.reading}><h2 style={{color:result.color==='#451a03'?'#caa17a':result.color}}>{meaning[uk?0:1]}</h2><p>{meaning[uk?2:3]}</p><p className={styles.note}>{result.method==='symbolic-random'?t('Колір обрано випадково за оригінальною символічною методикою: вираженої категорії не визначено.','The original symbolic fallback chose a random color: no sufficiently strong category was selected.'):t('Колір обрано за авторською відповідністю оцінок міміки.','Color selected using the original facial-expression mapping.')}</p></article>}
  {bio&&<section><h2>{t('Біоритми','Biorhythms')}</h2><div className={styles.cycles}>{bio.map((v,i)=><div key={i}><strong style={{color:chartColors[i]}}>{v}%</strong><span>{(uk?['Фізичний','Емоційний','Інтелектуальний','Духовний']:['Physical','Emotional','Intellectual','Spiritual'])[i]}</span></div>)}</div><p className={styles.note}>{t('Математичні цикли, не прогноз здоров’я.','Mathematical cycles, not health predictions.')}</p><div className={styles.controls}><button aria-pressed={range===7} onClick={()=>setRange(7)}>7 {t('днів','days')}</button><button aria-pressed={range===30} onClick={()=>setRange(30)}>30 {t('днів','days')}</button></div><svg viewBox="0 0 330 120" role="img" aria-label={t('Графік чотирьох циклів','Four cycle chart')}>{[10,60,110].map(y=><line key={y} x1="5" x2="325" y1={y} y2={y} stroke="#525267"/>)}{PERIODS.map((p,i)=><polyline key={p} fill="none" stroke={chartColors[i]} strokeWidth="2" points={Array.from({length:range},(_,n)=>[5+n*320/(range-1),110-cycle(days+n,p)]).map(x=>x.join(',')).join(' ')}/>)}</svg></section>}
  {result&&<div className={styles.controls}>{portrait&&<a href={portrait} download="galaxiaura.png">{t('Зберегти PNG','Save PNG')}</a>}<button onClick={()=>window.print()}>{t('Друк / зберегти PDF','Print / save PDF')}</button><button onClick={reset}>{t('Очистити','Clear')}</button></div>}
  <footer><a href="https://aura.elholistico.com.ar/" target="_blank" rel="noreferrer">{attribution}</a><small>{ALGORITHM_VERSION}</small></footer>
 </section>;
}
