import {auraReport} from '../../../lib/aura/report-content';
import type {AuraColor} from '../../../lib/aura/core';
import {PERIODS,cycle} from '../../../lib/aura/core';
import styles from './Aura.module.css';
import ChakraMap from './ChakraMap';
const labels={uk:['Фізичний','Емоційний','Інтелектуальний','Духовний'],en:['Physical','Emotional','Intellectual','Spiritual']};
export default function AuraReport({locale,color,days,values}:{locale:'uk'|'en';color:AuraColor;days:number;values:number[]}){
 const uk=locale==='uk',t=(u:string,e:string)=>uk?u:e,r=auraReport(color,locale);
 const meanings=uk?['Тема активності та відпочинку.','Тема почуттів і взаємин.','Тема навчання та зосередження.','Тема споглядання та внутрішнього пошуку.']:['Activity and rest.','Feelings and relationships.','Learning and concentration.','Contemplation and inner exploration.'];
 return <section className={styles.report} aria-label={t('Повний звіт аури','Full aura report')}>
 <article className={styles.reportSection}><small>{t('01 · ТРАКТУВАННЯ','01 · INTERPRETATION')}</small><h2>{r.name}</h2><p>{r.analysis}</p><div className={styles.mantra}><strong>{t('Мантра для споглядання','Mantra for contemplation')}</strong><p>«{r.mantra}»</p></div></article>
 <article className={styles.reportSection}><small>{t('02 · ДУХОВНА СИМВОЛІКА','02 · SPIRITUAL SYMBOLISM')}</small><h2>{t('Чакри та метафізичний промінь','Chakras and metaphysical ray')}</h2><p><strong>{t('Чакра / центр:','Chakra / center:')}</strong> {r.chakra}</p><p><strong>{t('Промінь:','Ray:')}</strong> {r.ray}</p><h3>{t('Чакри, пов’язані з кольором вашої аури','Chakras associated with your aura color')}</h3><ChakraMap locale={locale} color={color}/><h3>{t('Духовні наставники та стихії','Spiritual guides and elements')}</h3><p>{r.guides}</p><p>{r.elements}</p><h3>{t('Метафізичне значення','Metaphysical meaning')}</h3><p>{r.metaphysics}</p><h3>{t('Візуалізація та духовне звернення','Visualization and invocation')}</h3><p>{r.invocation}</p></article>
 <article className={styles.reportSection}><small>{t('03 · БІОРИТМИ','03 · BIORHYTHMS')}</small><h2>{t('Динаміка чотирьох циклів','Dynamics of the four cycles')}</h2><div className={styles.cycleDetails}>{PERIODS.map((p,i)=>{const next=cycle(days+1,p),delta=next-values[i]!;return <div key={p}><strong>{labels[locale][i]} · {values[i]}%</strong><p>{meanings[i]}</p><p>{t('Завтра','Tomorrow')}: {next}% · {delta>0?t('Зростання','Rising'):delta<0?t('Спад','Falling'):t('Без змін','Stable')}</p></div>})}</div></article>
 <article className={styles.reportSection}><small>{t('04 · ПРАКТИКИ','04 · PRACTICES')}</small><h2>{t('Практичні рекомендації','Practical suggestions')}</h2><ol>{r.practices.map(p=><li key={p.title}><h3>{p.title}</h3><p>{p.description}</p></li>)}</ol></article>
 </section>;
}
