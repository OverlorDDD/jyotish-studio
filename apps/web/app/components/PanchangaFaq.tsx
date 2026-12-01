import type {PortalLocale} from '../../lib/brand';
import styles from './PanchangaFaq.module.css';

type QA={q:string;a:string};
export const PANCHANGA_FAQ:Record<PortalLocale,QA[]>={
 uk:[
  {q:'Що в Панчанзі залежить від міста?',a:'Тітхі змінюється в одну мить у всьому світі. Часовий пояс визначає, що покаже годинник, а місцевий схід Сонця — яке тітхі відкриває ведичний день. Години Раху-кали залежать від місцевого сходу й заходу Сонця та дня тижня.'},
  {q:'Що таке Раху-кала?',a:'Восьма частина світлового дня, яку традиція вважає невдалою для важливих починань. Щодня вона припадає на інший час, тож її рахують окремо для кожної дати й місця.'},
  {q:'Що таке Бхадра (Вішті-карана)?',a:'Половина місячного дня, яку традиція залишає для звичних справ, прибирання й завершення розпочатого. Нові важливі справи в цей час не починають.'},
  {q:'Що таке Екадаші?',a:'11-й день кожної половини місячного циклу, день посту й духовної практики. Буває двічі на місяць.'},
  {q:'Чи можна покладатися на ці поради?',a:'Схід Сонця, фази Місяця й переходи ми рахуємо астрономічно точно за Swiss Ephemeris. Поради щодо справ — це правила ведичної традиції, а не наукові прогнози: вони допомагають обрати час, але рішення лишається за вами.'}
 ],
 en:[
  {q:'Which parts of Panchanga depend on the city?',a:'A tithi changes at the same instant worldwide. The time zone determines the clock reading. Local sunrise determines which tithi opens the Vedic day. Rahu Kalam depends on local sunrise, sunset and the weekday.'},
  {q:'What is Rahu Kalam?',a:'One eighth of the daylight hours that tradition treats as unlucky for important beginnings. It falls at a different time each day, so it is calculated for every date and place.'},
  {q:'What is Bhadra (Vishti karana)?',a:'A half of a lunar day that tradition keeps for routine work, tidying up and finishing what you began. Important new things are not started during it.'},
  {q:'What is Ekadashi?',a:'The 11th day of each half of the lunar cycle, a day of fasting and spiritual practice. It comes twice a month.'},
  {q:'Can I rely on this guidance?',a:'Sunrise, Moon phases and transitions are calculated astronomically with Swiss Ephemeris. The advice about activities follows the rules of the Vedic tradition rather than scientific forecasts: it helps you choose a time, and the decision stays yours.'}
 ]
};
/** Short answers to common beginner questions, with FAQ structured data. */
export default function PanchangaFaq({locale}:{locale:PortalLocale}){
 const items=PANCHANGA_FAQ[locale];
 const jsonLd=JSON.stringify({'@context':'https://schema.org','@type':'FAQPage',inLanguage:locale,
  mainEntity:items.map(x=>({'@type':'Question',name:x.q,acceptedAnswer:{'@type':'Answer',text:x.a}}))}).replace(/</g,'\\u003c');
 return <section className={styles.section} data-testid="panchanga-faq" aria-labelledby="panchanga-faq-heading">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd}}/>
  <h2 id="panchanga-faq-heading">{locale==='uk'?'Часті запитання':'Frequently asked questions'}</h2>
  {items.map(x=><details key={x.q}><summary>{x.q}</summary><p>{x.a}</p></details>)}
 </section>;
}
