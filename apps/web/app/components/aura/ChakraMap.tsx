import type {AuraColor} from '../../../lib/aura/core';
import styles from './Aura.module.css';
const centers=[
 {id:'crown',color:'#a855f7',uk:'Сахасрара · коронна',en:'Sahasrara · crown'},
 {id:'brow',color:'#818cf8',uk:'Аджна · третє око',en:'Ajna · third eye'},
 {id:'throat',color:'#38bdf8',uk:'Вішуддха · горлова',en:'Vishuddha · throat'},
 {id:'heart',color:'#34d399',uk:'Анахата · серцева',en:'Anahata · heart'},
 {id:'solar',color:'#facc15',uk:'Маніпура · сонячне сплетіння',en:'Manipura · solar plexus'},
 {id:'sacral',color:'#fb923c',uk:'Свадхіштхана · сакральна',en:'Svadhisthana · sacral'},
 {id:'root',color:'#ef4444',uk:'Муладхара · коренева',en:'Muladhara · root'}
] as const;
const focus:Record<AuraColor,readonly string[]>={'#a855f7':['crown','brow'],'#ec4899':['heart'],'#34d399':['heart'],'#fef08a':['solar'],'#3b82f6':['throat'],'#ef4444':['root'],'#451a03':['root','sacral']};
export default function ChakraMap({locale,color}:{locale:'uk'|'en';color:AuraColor}){
 const uk=locale==='uk',active=focus[color];
 return <div className={styles.chakraMap}><svg viewBox="0 0 132 246" role="img" aria-label={uk?'Символічна схема семи чакр':'Symbolic seven-chakra map'}>
  <path d="M66 12V233" stroke="#8190a6" strokeDasharray="3 5" fill="none"/>
  <ellipse cx="66" cy="45" rx="22" ry="26" stroke="#8190a6" fill="none"/>
  <path d="M55 68V78Q24 81 20 113L9 190M77 68V78Q108 81 112 113L123 190M38 108L32 174 43 230M94 108L100 174 89 230" fill="none" stroke="#8190a6" strokeWidth="1.6" strokeLinecap="round"/>
  {centers.map((c,i)=><g key={c.id}><circle cx="66" cy={16+i*32} r={active.includes(c.id)?13:8} fill={c.color} fillOpacity={active.includes(c.id)?.95:.6}/>{active.includes(c.id)&&<circle cx="66" cy={16+i*32} r="17" stroke={c.color} fill="none" strokeDasharray="3 2"/>}</g>)}
 </svg><div>{centers.map(c=><div key={c.id} className={active.includes(c.id)?styles.chakraFocus:styles.chakraRow}><i style={{background:c.color}}/>{c[locale]}{active.includes(c.id)&&<strong> · {uk?'відповідність':'association'}</strong>}</div>)}</div></div>;
}
