'use client';
/** The people around: whose day is easy and whose is hard. Names and signs live only in this browser. */
import {useEffect,useState} from 'react';
import {SIGNS,shortDay,glyph} from '../../../lib/horoscope-signs';
import {besideThem,dayFor,sharedDay,type Person,type Sky} from '../../../lib/my-universe';
import type {Tone} from '../../../lib/sky/vedic-texts';
import MoonForm from './MoonForm';
import styles from './MyUniverse.module.css';
const KEY='gx-my-circle-v1',LIMIT=8;
export const TONE:Record<Tone,{uk:string;en:string}>={good:{uk:'легкий день',en:'easy day'},even:{uk:'рівний день',en:'even day'},careful:{uk:'обережний день',en:'careful day'}};
const valid=(x:unknown):x is Person=>{const p=x as Person;return !!p&&typeof p.id==='string'&&typeof p.name==='string'&&Number.isInteger(p.moon)&&p.moon>=1&&p.moon<=12&&(p.star==null||(Number.isInteger(p.star)&&p.star>=1&&p.star<=27));};
const read=():Person[]=>{try{const x=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(x)?x.filter(valid).slice(0,LIMIT):[];}catch{return [];}};
export default function MyCircle({lang,me,today,now}:{lang:'uk'|'en';me:Sky;today:string;now:number}){
 const uk=lang==='uk',[people,setPeople]=useState<Person[]>([]),[adding,setAdding]=useState(false);
 useEffect(()=>setPeople(read()),[]);
 const save=(next:Person[])=>{setPeople(next);try{localStorage.setItem(KEY,JSON.stringify(next));}catch{/* private mode */}};
 const mine=dayFor(me,today,now).tone,best=people.length?sharedDay([me,...people],today):null;
 return <section className={styles.card} data-testid="my-circle" aria-labelledby="circle-title"><h2 id="circle-title">{uk?'Ваші люди сьогодні':'Your people today'}</h2>
  {!people.length&&<p>{uk?'Додайте чоловіка, маму чи подругу. Побачите, у кого легкий день, а кого краще не чіпати.':'Add your partner, mom or a friend. See who has an easy day and who is better left alone.'}</p>}
  {!!people.length&&<ul className={styles.people}>{people.map(p=>{const tone=dayFor(p,today,now).tone;return <li key={p.id} data-tone={tone}><span aria-hidden="true">{glyph(SIGNS[p.moon-1])}</span><div><strong>{p.name}</strong> <em>{TONE[tone][lang]}</em><p>{besideThem(mine,tone)[lang]}</p></div>
   <button type="button" aria-label={(uk?'Прибрати: ':'Remove: ')+p.name} onClick={()=>save(people.filter(x=>x.id!==p.id))}>×</button></li>;})}</ul>}
  {!!people.length&&<p className={styles.best}>{best?<><strong>{uk?'Найкращий спільний день: ':'Best shared day: '}{shortDay(best.date,lang)}.</strong> {uk?'Ні в кого немає важкого дня.':'Nobody has a hard day.'}</>:(uk?'Цього тижня немає дня, легкого для всіх. Зустрічайтеся по двоє.':'No day this week is easy for everyone. Meet in twos.')}</p>}
  {people.length<LIMIT&&(adding||!people.length?<MoonForm lang={lang} withName button={uk?'Додати':'Add'} onFound={x=>{save([...people,{id:String(Date.now()),name:x.name,moon:x.moon,star:x.star}]);setAdding(false);}}/>:<button type="button" className="as-button as-button-secondary" onClick={()=>setAdding(true)}>{uk?'Додати ще людину':'Add another person'}</button>)}
  <p className={styles.small}>{uk?'Імена й знаки зберігає лише цей браузер. На сервер імена не йдуть, дати народження ми не зберігаємо.':'Only this browser keeps names and signs. Names are never sent, and birth dates are not kept.'}</p></section>;
}
