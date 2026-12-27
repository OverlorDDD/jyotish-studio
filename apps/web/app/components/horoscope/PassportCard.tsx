/** The three signs of a Star Passport. Used on the natal page and on a shared passport. */
import {SIGNS,glyph,type HoroLocale} from '../../../lib/horoscope-signs';
import type {PassportSigns} from '../../../lib/passport-code';
import {elClass} from './parts';
import styles from './PassportCard.module.css';
export const passportTitle=(p:PassportSigns,l:HoroLocale)=>l==='uk'
 ?p.west.n===p.vedic.n?p.west.uk+' і на Заході, і у Ведах':p.west.uk+' на Заході, '+p.vedic.uk+' у Ведах'
 :p.west.n===p.vedic.n?p.west.en+' in the West and in the Vedas':p.west.en+' in the West, '+p.vedic.en+' in the Vedas';
export default function PassportCard({signs,locale,heading='h2',title,moonOptions=[],explain=false}:{signs:PassportSigns;locale:HoroLocale;heading?:'h1'|'h2';title?:string;moonOptions?:number[];explain?:boolean}){
 const uk=locale==='uk',H=heading,moon=signs.moon;
 const same=signs.west.n===signs.vedic.n;
 // Two equal cards would look like a mistake, so a matching Sun takes one.
 const rows=[...(same?[{k:uk?'Сонце на Заході й у Ведах':'Western and Vedic Sun',s:signs.west}]:[{k:uk?'Західне Сонце':'Western Sun',s:signs.west},{k:uk?'Ведичне Сонце':'Vedic Sun',s:signs.vedic}]),...(moon?[{k:uk?'Ведичний Місяць':'Vedic Moon',s:moon}]:[])];
 return <section className={styles.card} data-testid="passport-card" aria-labelledby="passport-title">
  <H id="passport-title" tabIndex={-1}>{title??passportTitle(signs,locale)}</H>
  {explain&&<p className={styles.explain}>{same?(uk?'Так буває приблизно в кожного п’ятого: ви народилися наприкінці західного знака, де обидва зодіаки сходяться. Різницю шукайте в Місяці.':'This happens to about one person in five: you were born at the end of a Western sign, where both zodiacs agree. Look for the difference in the Moon.')
   :(uk?'Помилки немає. Ведичний зодіак рахують від зір, і нині він зсунутий приблизно на 24° від західного.':'This is no mistake. The Vedic zodiac is measured from the stars and now stands about 24° apart from the Western one.')}</p>}
  <ul>{rows.map(r=><li key={r.k} className={elClass(r.s)}><span aria-hidden="true">{glyph(r.s)}</span><div><small>{r.k}</small><b>{uk?r.s.uk:r.s.en}</b><p>{r.s.traits[locale]}</p></div></li>)}
   {!moon&&moonOptions.length>1&&<li><span aria-hidden="true">☽︎</span><div><small>{uk?'Ведичний Місяць':'Vedic Moon'}</small><b>{moonOptions.map(n=>uk?SIGNS[n-1].uk:SIGNS[n-1].en).join(uk?' або ':' or ')}</b><p>{uk?'того дня Місяць змінив знак, точно скаже час народження':'the Moon changed sign that day; your birth time will settle it'}</p></div></li>}</ul>
 </section>;
}
