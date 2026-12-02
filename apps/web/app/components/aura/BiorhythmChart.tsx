'use client';
import {useState} from 'react';
import {PERIODS,cycle} from '../../../lib/aura/core';
import styles from './Aura.module.css';
const colors=['#f87171','#38bdf8','#facc15','#c084fc'];
const names={uk:['Фізичний','Емоційний','Інтелектуальний','Духовний'],en:['Physical','Emotional','Intellectual','Spiritual']};
export default function BiorhythmChart({locale,values,days,today,projection=false}:{locale:'uk'|'en';values:number[];days:number;today:string;projection?:boolean}){
 const [range,setRange]=useState<7|30>(30),[offset,setOffset]=useState(0);const uk=locale==='uk';
 const lo=-Math.min(days,range===7?3:14),hi=range-1+lo;
 const at=(i:number)=>new Date(Date.parse(today+'T00:00:00Z')+i*86400000);
 const fmt=new Intl.DateTimeFormat(uk?'uk-UA':'en-GB',{day:'2-digit',month:'short',timeZone:'UTC'});
 const selected=Math.max(lo,Math.min(hi,offset));
 return <section className={styles.bioPanel}>
  <div className={styles.bioHeader}><div><small>{uk?'ЧОТИРИ ЦИКЛИ':'FOUR CYCLES'}</small><h2>{uk?'Ваші біоритми сьогодні':'Your biorhythms today'}</h2></div><span>{fmt.format(at(0))}</span></div>
  <div className={styles.cycles}>{values.map((v,i)=><div key={i}><svg viewBox="0 0 90 90" aria-hidden="true"><circle cx="45" cy="45" r="36" fill="none" stroke="#33435b" strokeWidth="6"/><circle cx="45" cy="45" r="36" fill="none" stroke={colors[i]} strokeWidth="6" strokeLinecap="round" strokeDasharray={v*2.26195+' 226.195'} transform="rotate(-90 45 45)"/><text x="45" y="51" textAnchor="middle" fontSize="22" fontWeight="600" fill={colors[i]}>{v}%</text></svg><strong>{names[locale][i]}</strong><small>{PERIODS[i]} {uk?'днів':'days'}</small></div>)}</div>
  <div className={styles.bioHeader}><h3>{uk?'Динаміка біоритмів':'Biorhythm timeline'}</h3><div className={styles.range}>{([7,30] as const).map(n=><button key={n} aria-pressed={range===n} onClick={()=>{setRange(n);setOffset(0);}}>{n} {uk?'днів':'days'}</button>)}</div></div>
  <div className={styles.legend}>{names[locale].map((n,i)=><span key={n}><i style={{background:colors[i]}}/>{n}</span>)}</div>
  <div className={styles.screenGraph}>{projection?<Projection locale={locale} days={days} today={today} range={range}/>:<Timeline locale={locale} days={days} today={today} values={values} range={range} offset={offset}/>}</div>
  <div className={styles.printGraphs}>{([7,30] as const).map(n=><div key={n}><h3>{uk?'Наступні':'Next'} {n} {uk?'днів':'days'}</h3><Projection locale={locale} days={days} today={today} range={n}/></div>)}</div>
  {!projection&&<><label className={styles.dayPicker}>{uk?'Виберіть день на графіку':'Explore a day on the chart'}<input type="range" min={lo} max={hi} value={selected} onChange={e=>setOffset(Number(e.target.value))}/></label>
  <div className={styles.dayValues}><strong>{fmt.format(at(selected))}{selected===0?(uk?' · сьогодні':' · today'):''}</strong>{PERIODS.map((p,i)=><span key={p} style={{color:colors[i]}}>{names[locale][i]}: {cycle(days+selected,p)}%</span>)}</div></>}
  <p className={styles.note}>{uk?'Біоритми розраховано за датою народження.':'Biorhythms are calculated from your birth date.'}</p>
 </section>;
}

function Timeline({locale,days,today,values,range,offset=0,future=false}:{locale:'uk'|'en';days:number;today:string;values:number[];range:7|30;offset?:number;future?:boolean}){
 const uk=locale==='uk',lo=future?0:-Math.min(days,range===7?3:14),hi=range-1+lo;
 const x=(n:number)=>45+(n-lo)*490/(hi-lo),y=(v:number)=>20+(100-v)*1.7;
 const at=(i:number)=>new Date(Date.parse(today+'T00:00:00Z')+i*86400000);
 const fmt=new Intl.DateTimeFormat(uk?'uk-UA':'en-GB',{day:'2-digit',month:'short',timeZone:'UTC'});
 const selected=Math.max(lo,Math.min(hi,offset)),ticks=Array.from(new Set([lo,Math.ceil(lo/2),0,Math.floor(hi/2),hi])).sort((a,b)=>a-b);
 return <svg className={styles.graph} viewBox="0 0 560 231" role="img" aria-label={uk?'Графік біоритмів зі шкалою від 0 до 100 відсотків та датами':'Biorhythm chart with dates and percentage scale'}>
   {[0,25,50,75,100].map(v=><g key={v}><line x1="45" x2="535" y1={y(v)} y2={y(v)} stroke="#526078" strokeOpacity=".45"/><text x="38" y={y(v)+4} fill="#b9c4d4" textAnchor="end" fontSize="10">{v}%</text></g>)}
   {ticks.map(n=><g key={n}><line x1={x(n)} x2={x(n)} y1="20" y2="190" stroke="#526078" strokeOpacity=".25"/><text x={x(n)} y="216" fontSize="10" textAnchor="middle" fill="#b9c4d4">{fmt.format(at(n))}</text></g>)}
   <line x1={x(0)} x2={x(0)} y1="15" y2="193" stroke="#e7bd72" strokeWidth="1.5" strokeDasharray="4 4"/><text x={x(0)} y="11" fill="#f6dca4" fontSize="10" textAnchor={future?'start':'middle'}>{uk?'СЬОГОДНІ':'TODAY'}</text>
   {PERIODS.map((p,i)=><g key={p}><polyline fill="none" stroke={colors[i]} strokeWidth="2.2" points={Array.from({length:(hi-lo)*8+1},(_,k)=>{const d=lo+k/8;return x(d)+','+y((Math.sin(2*Math.PI*(days+d)/p)+1)*50);}).join(' ')}/><circle cx={x(0)} cy={y(values[i])} r="3.7" fill={colors[i]} stroke="#fff" strokeWidth="1.1"/></g>)}
   {selected!==0&&<g><line x1={x(selected)} x2={x(selected)} y1="20" y2="190" stroke="#e9edf5" strokeDasharray="2 3"/>{PERIODS.map((p,i)=><circle key={p} cx={x(selected)} cy={y(cycle(days+selected,p))} r="3.5" fill={colors[i]} stroke="white"/>)}</g>}
  </svg>;
}

export function Projection({locale,days,today,range}:{locale:'uk'|'en';days:number;today:string;range:7|30}){
 const indices=range===7?[0,1,2,3,4,5,6]:[0,5,10,15,20,25],fmt=new Intl.DateTimeFormat(locale==='uk'?'uk-UA':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
 const group=490/indices.length,bar=group*.17;
 return <svg className={styles.graph} viewBox="0 0 560 231" role="img" aria-label={locale==='uk'?'Майбутні значення чотирьох біоритмів':'Upcoming four biorhythm values'}>
 {[0,25,50,75,100].map(v=><g key={v}><line x1="45" x2="535" y1={190-v*1.7} y2={190-v*1.7} stroke="#526078" strokeOpacity=".45"/><text x="38" y={194-v*1.7} textAnchor="end" fill="#b9c4d4" fontSize="10">{v}%</text></g>)}
 {indices.map((d,i)=><g key={d}>{PERIODS.map((p,j)=>{const v=cycle(days+d,p);return <rect key={p} x={45+group*i+group*.15+j*bar} y={190-v*1.7} width={bar-1} height={v*1.7} rx="1" fill={colors[j]}><title>{names[locale][j]}: {v}%</title></rect>})}<text x={45+group*(i+.5)} y="212" textAnchor="middle" fill="#b9c4d4" fontSize="10">{fmt.format(new Date(Date.parse(today+'T00:00:00Z')+d*86400000))}</text></g>)}
 </svg>;
}
