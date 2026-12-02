import {auraReport} from '../../../lib/aura/report-content';
import {PERIODS,cycle,type AuraReading} from '../../../lib/aura/core';
import ChakraMap from './ChakraMap';
import {Projection} from './BiorhythmChart';
import styles from './Aura.module.css';
const colors=['#be3535','#087ca9','#987000','#8650ba'];
export default function AuraPrintDocument({locale,reading,portrait,birth,day,days,values,meaning}:{locale:'uk'|'en';reading:AuraReading;portrait:string;birth:string;day:string;days:number;values:number[];meaning:string}){
 const uk=locale==='uk',t=(u:string,e:string)=>uk?u:e;
 const r=auraReport(reading.color,locale);
 const names=uk?['Фізичний','Емоційний','Інтелектуальний','Духовний']:['Physical','Emotional','Intellectual','Spiritual'];
 const heading=t('Персональний звіт GalaxiAura','Personal GalaxiAura report');
 const section=(n:number,title:string)=><header className={styles.paperHeader}><small>GALAXIORA · EL HOLÍSTICO</small><h2>{title}</h2><span>{day} · {n}/3</span></header>;
 return <div className={styles.printDocument} data-gaura-print>
  <section className={styles.paperPage} data-gaura-print-page="1">
   <header className={styles.paperHeader}><small>GALAXIORA · EL HOLÍSTICO</small><h1>{heading}</h1>
    <p>{t('Адаптовано на основі оригінального інструмента Aura Reader від Javier Scavino, El Holístico (Аргентина).','Adapted from the original Aura Reader tool by Javier Scavino, El Holístico (Argentina).')} <a href="https://aura.elholistico.com.ar/">Aura Reader — El Holístico</a></p>
    <p>{t('Дата народження','Birth date')}: {birth} · {t('Дата сеансу','Session date')}: {day}</p>
   </header>
   {portrait&&<img className={styles.paperPortrait} src={portrait} alt={t('Портрет аури','Aura portrait')}/>}
   <article className={styles.paperCard}>
    <div className={styles.paperColor}><span style={{backgroundColor:reading.color}} aria-hidden="true"/><div><small>{reading.method==='expression'?t('Колір аури','Aura color'):t('Резервний колір для споглядання','Fallback contemplation color')}</small><h2>{r.name}</h2><p>{meaning}</p></div></div>
    <p>{r.analysis}</p>
    {reading.method!=='expression'&&<p className={styles.paperNote}>{reading.method==='symbolic-random'?t('Колір для споглядання обрано випадково за недостатньої вираженості даних сеансу.','Contemplation color selected randomly when session data was inconclusive.'):t('Збережено колір попереднього сеансу за недостатньої вираженості нових даних.','Previous session color retained when new session data was inconclusive.')}</p>}
   </article>
   <p className={styles.paperNote}>{t('Кольорова візуалізація за даними камери. Значення кольорів — духовна символіка; біоритми — календарні цикли.','Color visualization from camera data. Color meanings are spiritual symbolism; biorhythms are calendar cycles.')}</p>
  </section>
  <section className={styles.paperPage} data-gaura-print-page="2">
   {section(2,t('Чакри та практики','Chakras and practices'))}
   <article className={styles.paperCard}><h3>{t('Чакри, пов’язані з кольором','Chakras associated with the color')}</h3><p>{r.chakra}</p><ChakraMap locale={locale} color={reading.color}/></article>
   <article className={styles.paperCard}><h3>{t('Практичні рекомендації','Practical suggestions')}</h3><ol>{r.practices.map(p=><li key={p.title}><strong>{p.title}</strong><p>{p.description}</p></li>)}</ol></article>
  </section>
  <section className={styles.paperPage} data-gaura-print-page="3">
   {section(3,t('Ваші біоритми сьогодні','Your biorhythms today'))}
   <article className={styles.paperCard}><div className={styles.paperCycles}>{PERIODS.map((p,i)=><div key={p}><strong>{names[i]}</strong><b style={{color:colors[i]}}>{values[i]}%</b><small>{p} {t('днів','days')}</small><small>{t('Завтра','Tomorrow')}: {cycle(days+1,p)}%</small></div>)}</div></article>
   {([7,30] as const).map(n=><article className={styles.paperCard} key={n}><h3>{t('Наступні','Next')} {n} {t('днів','days')}</h3><div className={styles.paperLegend}>{names.map((name,i)=><span key={name}><i style={{background:['#f87171','#38bdf8','#facc15','#c084fc'][i]}}/>{name}</span>)}</div><Projection locale={locale} days={days} today={day} range={n}/></article>)}
   <p className={styles.paperNote}>{t('Біоритми розраховано за датою народження.','Biorhythms are calculated from your birth date.')}</p>
  </section>
 </div>;
}
