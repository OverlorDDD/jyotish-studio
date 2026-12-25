/** Today's zodiac drawn from the calculated longitudes (server component, plain SVG). */
import {SIGNS,glyph,type HoroLocale} from '../../../lib/horoscope-signs';
import {PLANETS,type DaySky,type SkyBody} from '../../../lib/sky/day-sky';
import {PLANET_NAME} from '../../../lib/sky/reading';
import styles from './Sky.module.css';
export const PLANET_GLYPH:Record<SkyBody,string>={Sun:'☉',Moon:'☽',Mercury:'☿',Venus:'♀',Mars:'♂',Jupiter:'♃',Saturn:'♄'};
const COLOR:Record<string,string>={fire:'#F0A06B',earth:'#B8C98A',air:'#9EC1F0',water:'#7FD3D9'};
const at=(deg:number,r:number)=>{const a=(180-deg)*Math.PI/180;return [200+r*Math.cos(a),200+r*Math.sin(a)].map(n=>Math.round(n*10)/10);};
export default function SkyWheel({sky,locale,sign}:{sky:DaySky;locale:HoroLocale;sign?:number}){
 const uk=locale==='uk';
 const bodies=(['Moon',...PLANETS] as SkyBody[]).map(b=>({b,lon:sky.lon[b],r:112})).sort((x,y)=>x.lon-y.lon);
 // Neighbours closer than 13° step towards the centre so glyphs never overlap.
 bodies.forEach((p,i)=>{const prev=bodies[i-1];if(prev&&p.lon-prev.lon<13)p.r=prev.r<=76?112:prev.r-36;});
 const label=(uk?'Небо сьогодні: ':'The sky today: ')+bodies.map(p=>{const s=SIGNS[Math.floor(p.lon/30)];return PLANET_NAME[p.b][locale]+' — '+(uk?s.uk:s.en);}).join(', ');
 return <svg className={styles.wheel} viewBox="0 0 400 400" role="img" aria-label={label}>
  <circle cx="200" cy="200" r="190" className={styles.ringOuter}/><circle cx="200" cy="200" r="142" className={styles.ringInner}/>
  {SIGNS.map((s,i)=>{
   const [x1,y1]=at(i*30,142),[x2,y2]=at(i*30,190),[gx,gy]=at(i*30+15,166),[ax,ay]=at(i*30,190),[bx,by]=at((i+1)*30,190),[cx,cy]=at((i+1)*30,142);
   return <g key={s.slug}>
    {sign===s.n&&<path d={`M${ax} ${ay}A190 190 0 0 0 ${bx} ${by}L${cx} ${cy}A142 142 0 0 1 ${x1} ${y1}Z`} fill={COLOR[s.element.en]} opacity=".26"/>}
    <line x1={x1} y1={y1} x2={x2} y2={y2} className={styles.spoke}/>
    <text x={gx} y={gy} className={styles.signGlyph} fill={COLOR[s.element.en]} opacity={!sign||sign===s.n?1:.55}>{glyph(s)}</text>
   </g>;})}
  {bodies.map(p=>{const [x,y]=at(p.lon,p.r),[tx,ty]=at(p.lon,142),[ux,uy]=at(p.lon,134);return <g key={p.b}>
   <line x1={tx} y1={ty} x2={ux} y2={uy} className={styles.tick}/>
   <circle cx={x} cy={y} r="17" className={p.b==='Moon'?styles.moonDot:styles.planetDot}/>
   <text x={x} y={y} className={styles.planetGlyph} data-moon={p.b==='Moon'?'1':'0'}>{PLANET_GLYPH[p.b]+'︎'}</text></g>;})}
 </svg>;
}
