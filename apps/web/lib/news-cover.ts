/** Which picture goes with a story. Pictures: tools/news-art/covers.py → public/news/covers.
 * The choice is made from the subject, so a story about Mars never shows Venus. */
import type {NewsTopic,SkyEvent} from './news-public.ts';
import {TAROT_LIBRARY} from './tarot-meanings.ts';
import {tarotDeckArt} from './tarot-art.ts';
export const SIGN_SLUGS=['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'] as const;
export const COVERS=['mercury','venus','venus-dusk','mars','mars-close','jupiter','saturn','sun','moon-full','moon-first','moon-last','moon-new','moon-hills','eclipse-solar','eclipse-lunar','milky-way','meteors','lake-moon','dawn-hills','sea-sunrise','forest-mist','dunes','candle','lamps-river','lotus','stones',...SIGN_SLUGS.map(s=>'sign-'+s)] as const;
export type Cover={src:string;small:string;cards?:string[];own?:true};
export const cover=(name:string):Cover=>({src:'/news/covers/'+name+'.webp',small:'/news/covers/'+name+'-sm.webp'});
const hash=(s:string)=>[...s].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
const POOL:Record<NewsTopic,string[]>={
 astrology:['venus-dusk','jupiter','saturn','sun','milky-way'],
 jyotish:['moon-hills','milky-way','lamps-river','sign-taurus','sign-scorpio','sign-leo'],
 astronomy:['milky-way','meteors','saturn','jupiter','mars-close','moon-hills'],
 tarot:['candle','lake-moon'],
 yoga:['dawn-hills','sea-sunrise','forest-mist','dunes'],
 meditation:['stones','candle','lake-moon','forest-mist'],
 vedic:['lamps-river','lotus','candle'],
 'self-development':['dunes','sea-sunrise','lake-moon','dawn-hills','stones']};
const WORD:[RegExp,string[]][]=[[/\bsolar eclipse/i,['eclipse-solar']],[/\blunar eclipse/i,['eclipse-lunar']],[/\bmeteor/i,['meteors']],[/\bmercury\b/i,['mercury']],[/\bvenus\b/i,['venus','venus-dusk']],[/\bmars\b|curiosity|perseverance/i,['mars','mars-close']],
 [/\bjupiter\b/i,['jupiter']],[/\bsaturn\b/i,['saturn']],[/\bmoon|lunar|artemis/i,['moon-hills','moon-full']],[/\bsun\b|solar\b/i,['sun']],[/\blotus\b/i,['lotus']],[/\bcandle|trataka/i,['candle']],[/galax|milky way|nebula|hubble|webb|star\b/i,['milky-way']]];
export function eventCover(e:Pick<SkyEvent,'kind'|'body'>):string{
 const phase:Record<string,string>={new_moon:'moon-new',first_quarter:'moon-first',full_moon:'moon-full',last_quarter:'moon-last','solar-eclipse':'eclipse-solar','lunar-eclipse':'eclipse-lunar'};
 return phase[e.kind]||({Sun:'sun',Moon:'moon-hills',Mercury:'mercury',Venus:'venus',Mars:'mars',Jupiter:'jupiter',Saturn:'saturn'} as Record<string,string>)[e.body||'']||'milky-way';
}
/** Tarot cards named in an English title, in the order they are named. */
export function cardsInTitle(titleEn:string){
 const t=' '+titleEn.toLowerCase()+' ';
 return TAROT_LIBRARY.map(c=>({c,at:t.search(new RegExp('[^a-z](the )?'+c.name.en.toLowerCase().replace(/^the /,'')+'[^a-z]'))})).filter(x=>x.at>=0).sort((a,b)=>a.at-b.at).map(x=>x.c).slice(0,2);
}
/** `used` keeps one page from showing the same picture twice while others are free. */
export function storyCover(o:{id:string;topic:NewsTopic;titleEn:string;cover?:string},used?:Set<string>):Cover{
 // A picture of our own, uploaded in the editor.
 if(o.cover)return {src:'/api/v1/news-desk/media/'+o.cover,small:'/api/v1/news-desk/media/'+o.cover,own:true};
 const take=(names:string[])=>{const start=hash(o.id)%names.length,order=names.map((_,i)=>names[(start+i)%names.length]),name=order.find(n=>!used?.has(n))||order[0];used?.add(name);return cover(name);};
 if(o.topic==='tarot'||o.topic==='self-development'){
  const cards=cardsInTitle(o.titleEn).map(c=>tarotDeckArt(c.id)?.src).filter((x):x is string=>!!x);
  if(o.topic==='tarot'&&cards.length)return {...take(POOL.tarot),cards};
 }
 if(['astrology','astronomy','meditation','vedic'].includes(o.topic)){const hit=WORD.find(([re])=>re.test(o.titleEn));if(hit)return take(hit[1]);}
 return take(POOL[o.topic]);
}
/** Week and month reports: the constellation the Sun is passing (sidereal), and a landscape of the season. */
const SEASON=['moon-hills','lake-moon','dawn-hills','sea-sunrise','lotus','sea-sunrise','dunes','meteors','forest-mist','lamps-river','lamps-river','milky-way'];
export function reportCover(kind:'week'|'month',key:string):Cover{
 const m=Number(key.slice(5,7)),d=Number(key.slice(8,10)||1);
 if(kind==='month')return cover(SEASON[m-1]||'milky-way');
 return cover('sign-'+SIGN_SLUGS[(m+(d<15?7:8))%12]);
}
