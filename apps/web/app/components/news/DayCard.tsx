'use client';
/** Card of the day: the same for everyone, turned over by the reader. */
import {useState} from 'react';
import Link from 'next/link';
import styles from './NewsHub.module.css';
export type DayCardData={date:string;name:string;keys:string;text:string;href:string;src:string;srcSet:string;back:string};
export default function DayCard({locale,card}:{locale:'uk'|'en';card:DayCardData}){
 const uk=locale==='uk',[open,setOpen]=useState(false);
 return <section className={styles.tarot} aria-labelledby="day-card" data-testid="day-card">
  <button type="button" className={styles.flip} data-open={open?'1':'0'} aria-expanded={open} aria-label={open?card.name:(uk?'Перегорнути карту дня':'Turn over the card of the day')} onClick={()=>setOpen(true)}>
   <span><img src={card.back} alt="" width={150} height={235}/></span><span>{open&&<img src={card.src} srcSet={card.srcSet} sizes="190px" alt="" width={150} height={235}/>}</span></button>
  <div><small>{uk?'Таро · карта дня':'Tarot · card of the day'}</small>
   <h3 id="day-card">{open?card.name:(uk?'Одна карта на сьогодні':'One card for today')}</h3>
   <div aria-live="polite">{open?<><p className={styles.keys}>{card.keys}</p><p>{card.text}</p><Link href={card.href}>{uk?'Повне значення карти':'Full meaning of the card'}</Link></>:
    <p>{uk?'Подумайте про свій день і торкніться карти.':'Think of your day and touch the card.'}</p>}</div></div>
 </section>;
}
