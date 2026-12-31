/** What deserves an article. No AI. The rules in the owner's words: TOPICS.md.
 * World reports: an event with substance, not a local class, somebody's forecast or a photo gallery.
 * Our own columns: only when the sky or the calendar gives a reason within the next days. */
import * as A from '../../apps/web/lib/sky/vendor/astronomy-engine.js';
import {daySky,gap,kyivInstant,kyivParts,longitude,shiftDate,signOf} from '../../apps/web/lib/sky/day-sky.ts';
import {SIGNS} from '../../apps/web/lib/horoscope-signs.ts';
import {sidereal,starOf} from '../../apps/web/lib/sky/vedic-sky.ts';
const DAY=864e5,norm=x=>((x%360)+360)%360;

/** Other sites' horoscopes and readings: we do not retell someone's opinion as news. */
const FORECAST=/\b(horoscopes?|predictions?|forecasts?|free will astrology|(?:last )?word in astrology|(?:every|all|each) (?:zodiac )?signs?|zodiac signs?|week of|weekly|card of the day|readings?)\b/i;
/** Announcements that matter to one town. */
const LOCAL=/\b(class(?:es)?|workshops?|retreats?|registration|librar(?:y|ies)|studios?|community cent(?:er|re)|instructors?|things to do|near you|open house|tickets?|fundraisers?|coming to|gift guide|tips|ways to|reasons to|benefits of)\b/i;
/** Pictures of what everybody saw; a first photograph of something is news. */
const GALLERY=/\b(stunning|dazzl\w+|photos?|photograph\w*|pictures?|readers|lights? up|shin(?:e|es|ing) over)\b/i,FIRST=/\b(first|never before|discover\w*)\b/i;
/** Viewing guides for another country: our own sky calendar counts the hours for the reader's place. */
const GUIDE=/\b((?:how|where|when) to (?:see|spot|watch|look)|best (?:way|time|place)s? to|happening now|tonight|this (?:week|month|weekend)|what.?s up)\b/i;
/** Outside astronomy a report must tell of something found, made, opened to all or decided. */
const SUBSTANCE=/\b(stud(?:y|ies)|research\w*|scientists?|scholars?|historians?|archaeolog\w*|discover\w*|unearth\w*|excavat\w*|found|finds?|reveal\w*|manuscripts?|inscriptions?|museums?|exhibitions?|restor\w+|unesco|heritage|record|oldest|ancient|first ever|for the first time|translation|published|archives?|auction\w*)\b/i;
export function dull(title,topic){
 if(topic==='astronomy')return GUIDE.test(title)?'viewing guide':GALLERY.test(title)&&!FIRST.test(title)?'gallery':null;
 if(FORECAST.test(title))return 'forecast';
 if(LOCAL.test(title))return 'local';
 return SUBSTANCE.test(title)?null:'nothing happened';
}
/** One sky event comes back under many headlines, so its name is enough to recognise it. */
const SAME=[/meteor shower|shooting stars|quadrantid|lyrid|perseid|orionid|leonid|geminid/i,/super ?moon|full moon|closest moon/i,/eclipse/i,/aurora|northern lights/i,/retrograde/i];
/** Words every headline on our subjects may carry; the others name the story itself. */
const COMMON=new Set('astronomer astronomers scientist scientists researcher space nasa esa telescope webb james hubble planet planets exoplanet star stars galaxy galaxies universe comet asteroid moon lunar solar sun mars jupiter saturn venus mercury earth sky night light new year first oldest ancient discover discovered discovery finds found reveals study research mission images image signal spotted detected yoga meditation tarot astrology vedic festival india indian record light-years years'.split(' '));
/** `core`: words most headlines of the group share. `known` rows: {text,words,at}: the title and the lead of
 * an article already written. Three weeks are enough for a story to become news again. */
export function repeats(core,titles,known,now,days=21){
 const text=titles.join(' '),names=core.filter(w=>w.length>3&&!COMMON.has(w)&&!/^\d+$/.test(w));
 return known.some(k=>(!k.at||now-Date.parse(k.at)<=days*DAY)&&
  (SAME.some(re=>re.test(text)&&re.test(k.text))||names.length>0&&names.filter(w=>k.words.has(w)).length>=Math.max(Math.min(2,names.length),names.length/2)));
}

/** Tithi 1–30 at sunrise in Kyiv: a fast belongs to the day on which the Sun finds it. */
export function sunriseTithi(date){
 const rise=A.SearchRiseSet('Sun',new A.Observer(50.4501,30.5234,0),+1,new Date(kyivInstant(date)),1),ms=rise.date.getTime();
 return Math.floor(norm(longitude('Moon',ms)-longitude('Sun',ms))/12)+1;
}
export const AHEAD=3;
const PLANET={Mercury:/меркур/i,Venus:/венер/i,Mars:/марс/i,Jupiter:/юпітер/i,Saturn:/сатурн/i};
/** Reasons for a column from `date` on, the nearest first: {key,group,rest,date,why,name,...}.
 * `name`: what the headline must say, so that nobody has to guess what the column is about.
 * `rest`: for how many days the same reason is not taken again. */
export function occasions(topic,date){
 const days=Array.from({length:AHEAD+1},(_,i)=>shiftDate(date,i)),out=[];
 const add=(group,at,rest,name,why,more={})=>out.push({topic,group:topic+':'+group+':',key:topic+':'+group+':'+at,date:at,rest,name,why,...more});
 if(topic==='astrology')for(const body of ['Mercury','Venus','Mars']){
  const until=Date.parse(daySky(date).stays[body].until),at=kyivParts(until),sign=signOf(longitude(body,until+36e5));
  if(days.includes(at.date))add(body.toLowerCase()+'-'+sign,at.date,20,{uk:PLANET[body],en:new RegExp(body,'i')},`${body} enters ${SIGNS[sign-1].en} (tropical zodiac) on ${at.date} at ${at.time} Kyiv time`,{body});
 }
 if(topic==='jyotish')for(const d of days){
  const hit=daySky(d).aspects.find(a=>a.body==='Sun'&&(a.angle===0||a.angle===180));if(!hit)continue;
  const ms=Date.parse(hit.at);add('lunation',d,10,hit.angle?{uk:/повн/i,en:/full moon/i}:{uk:/молодик/i,en:/new moon/i},`${hit.angle?'Full':'New'} Moon on ${d} at ${kyivParts(ms).time} Kyiv time; it falls in this nakshatra`,{star:starOf(sidereal('Moon',ms))});
 }
 if(topic==='vedic')for(const d of days){
  // The one lunar day that families keep all year round. Its legend is the same twice a month, so one column a month is enough.
  const tithi=sunriseTithi(d);if(tithi===11||tithi===26)add('ekadashi',d,25,{uk:/екадаш/i,en:/ekadashi/i},`Ekadashi, the fast day of the ${tithi===11?'waxing':'waning'} Moon, falls on ${d} by the sunrise in Kyiv; in India the date may differ by a day`,{tithi});
 }
 if(topic==='astronomy')for(const d of days)for(const a of daySky(d).aspects){
  if(a.angle!==0||a.body==='Sun')continue;
  const e=gap(longitude(a.body,Date.parse(a.at)),longitude('Sun',Date.parse(a.at))),hour=e>0?18:6;
  if(Math.abs(e)<20)continue;
  const when=new Date(kyivInstant(d,hour)),apart=A.AngleBetween(A.GeoMoon(when),A.GeoVector(a.body,when,true));
  if(apart<=8)add('moon-planet',d,9,{uk:PLANET[a.body],en:new RegExp(a.body,'i')},`the Moon stands about ${Math.round(apart)}° from ${a.body} on ${d}, ${hour===18?'in the evening':'before sunrise'}`,{body:a.body,hour});
 }
 // Yoga, meditation, tarot and self-development have no calendar of their own: without a real report they are silent.
 return out.sort((a,b)=>a.date.localeCompare(b.date));
}
/** A reason already used, or rested too little, gives no second article. */
export const covered=(o,items,now)=>items.some(i=>i.key===o.key||i.key?.startsWith(o.group)&&now-Date.parse(i.publishedAt)<o.rest*DAY);
