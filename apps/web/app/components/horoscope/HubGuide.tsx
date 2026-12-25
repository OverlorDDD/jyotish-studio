/** Hub sections with facts that exist only on this page: today's comparison of
 * the twelve signs and the actual weights of the rating model (API horoscope-v3). */
import Link from 'next/link';
import styles from './Horoscope.module.css';
import {elClass} from './parts';
import {glyph,signPath,type HoroLocale,type HoroSystem,type SignInfo} from '../../../lib/horoscope-signs';
import {dayHighlights} from '../../../lib/day-highlights';
import type {DayReading} from '../../../lib/horoscope-v3';

const AREA={love:{uk:'Кохання',en:'Love'},work:{uk:'Робота',en:'Work'},money:{uk:'Гроші',en:'Money'}};
export function DayAcrossSigns({locale,system,signs}:{locale:HoroLocale;system:HoroSystem;signs:DayReading[]|null}){
 const uk=locale==='uk',h=dayHighlights(signs);
 if(!h||(!h.best.length&&!h.careful.length))return null;
 const links=(list:SignInfo[])=><p>{list.map((s,i)=><span key={s.slug}>{i>0&&', '}<Link className={styles.link+' '+elClass(s)} href={signPath(locale,system,s.slug)}><span aria-hidden="true">{glyph(s)} </span>{uk?s.uk:s.en}</Link></span>)}</p>;
 return <section className={styles.across} aria-labelledby="day-across" data-testid="day-across-signs">
  <h2 id="day-across" className={styles.sectionTitle}>{uk?'Кому сьогодні найлегше':'Who has the easiest day'}</h2>
  <div className={styles.best}>
   {h.best.map(b=><section key={b.area}><h3>{AREA[b.area][locale]} · {b.score}/5</h3>{links(b.signs)}</section>)}
   {h.careful.length>0&&<section><h3>{system==='vedic'?(uk?'Чандраштама: бережіть сили':'Chandrashtama: save your energy'):(uk?'Настрій: без поспіху':'Mood: go gently')}</h3>{links(h.careful)}</section>}
  </div>
 </section>;
}

// Keep in sync with WEIGHTS in apps/api/src/horoscope-v3.ts (checked by tools/iq1-index-quality.test.mjs).
export const RATING_WEIGHTS={mood:{Moon:3,Sun:1,Jupiter:1},love:{Venus:2,Moon:1.5,Jupiter:.5},
 work:{Sun:1,Mercury:1,Mars:1,Saturn:1,Moon:1.5},money:{Jupiter:1.5,Venus:1,Mercury:1,Moon:1},health:{Mars:1,Saturn:1,Sun:1,Moon:1.5}} as const;
const PLANET:Record<string,{uk:string;en:string}>={Sun:{uk:'Сонце',en:'Sun'},Moon:{uk:'Місяць',en:'Moon'},Mercury:{uk:'Меркурій',en:'Mercury'},Venus:{uk:'Венера',en:'Venus'},Mars:{uk:'Марс',en:'Mars'},Jupiter:{uk:'Юпітер',en:'Jupiter'},Saturn:{uk:'Сатурн',en:'Saturn'}};
const CAT:Record<keyof typeof RATING_WEIGHTS,{uk:string;en:string}>={mood:{uk:'Настрій',en:'Mood'},love:{uk:'Кохання',en:'Love'},work:{uk:'Робота',en:'Work'},money:{uk:'Гроші',en:'Money'},health:{uk:'Здоров’я',en:'Health'}};
export function RatingGuide({locale,system}:{locale:HoroLocale;system:HoroSystem}){
 const uk=locale==='uk',num=(n:number)=>uk?String(n).replace('.',','):String(n);
 return <section className={styles.guide} aria-labelledby="rating-guide" data-testid="rating-guide">
  <h2 id="rating-guide">{uk?'Звідки беруться оцінки від 1 до 5':'Where the 1–5 scores come from'}</h2>
  {system==='western'?<p>{uk
   ?'Щодня беремо положення семи планет опівдні за Києвом і рахуємо, у якому домі від вашого знака стоїть кожна. Таблиця сприятливих домів походить із «Пхаладіпіки», класичного твору з Джйотіш. Ми застосовуємо її до тропічного зодіаку, тож це власна методика Galaxiora, а не усталене правило західної школи.'
   :'Each day we take the positions of seven planets at noon in Kyiv and count which house each one occupies from your sign. The table of favourable houses comes from Phaladeepika, a classic of Jyotish. We apply it to the tropical zodiac, so this is Galaxiora’s own method rather than a standard Western rule.'}</p>
  :<p>{uk
   ?'Щодня беремо сидеричні положення семи планет опівдні за Києвом з аянамшею Лагірі та рахуємо доми від Місяця народження. Так радить «Пхаладіпіка», розділ 26. Коли Місяць заходить у восьмий дім, настають дні Чандраштами: оцінка настрою тоді не піднімається вище 2, решта — вище 3.'
   :'Each day we take the sidereal positions of seven planets at noon in Kyiv with the Lahiri ayanamsha and count houses from the natal Moon, as chapter 26 of Phaladeepika describes. When the Moon enters the eighth house, Chandrashtama begins: the mood score is then capped at 2 and the others at 3.'}</p>}
  <div className={styles.guideTable}><table>
   <caption>{uk?'Вага планет у кожній сфері':'Planet weights in each area'}</caption>
   <thead><tr><th scope="col">{uk?'Сфера':'Area'}</th><th scope="col">{uk?'Що враховуємо':'What counts'}</th></tr></thead>
   <tbody>{(Object.keys(RATING_WEIGHTS) as (keyof typeof RATING_WEIGHTS)[]).map(k=><tr key={k}><th scope="row">{CAT[k][locale]}</th>
    <td>{Object.entries(RATING_WEIGHTS[k]).sort((a,b)=>b[1]-a[1]).map(([p,w])=>PLANET[p][locale]+' ×'+num(w)).join(', ')}</td></tr>)}</tbody>
  </table></div>
  <p>{uk
   ?'Планета в сприятливому домі додає свою вагу, у несприятливому — ні. Дім Місяця ще трохи підвищує або знижує оцінки кохання, роботи, грошей і здоров’я. Якщо він восьмий від вашого знака, ми обмежуємо всі оцінки зверху. Оцінка 3 означає рівний день, а не поганий. Розрахунок для свого знака дивіться на його сторінці під заголовком «Чому так?».'
   :'A planet in a favourable house adds its weight; in an unfavourable one it adds nothing. The Moon’s house then nudges the love, work, money and health scores slightly up or down, and when it is the eighth from your sign every score is capped. A score of 3 means an even day, not a bad one. The calculation for your sign is on its page under “Why?”.'}</p>
  <p><Link className={styles.link} href={'/'+locale+'/methodology'}>{uk?'Методологія й перевірка точності':'Methodology and accuracy checks'}</Link>
   {' · '}<Link className={styles.link} href={'/'+locale+'/about'}>{uk?'Хто створює Galaxiora':'Who makes Galaxiora'}</Link></p>
 </section>;
}
