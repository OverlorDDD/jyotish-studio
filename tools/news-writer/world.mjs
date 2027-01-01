/** The world news index as open files. GDELT's search answers 429 to GitHub, but the same index is
 * published every 15 minutes as a file: address and headline of every English report it saw.
 * One pass a run serves all topics; nothing is stored. */
import {inflateRawSync} from 'node:zlib';
import {plain} from './facts.mjs';
const BASE='https://storage.googleapis.com/data.gdeltproject.org/gdeltv2/',QUARTER=9e5,MAX=60e6;
export const SUBJECT={
 astrology:/\b(astrolog\w+|zodiac|mercury retrograde|birth charts?)\b/i,
 jyotish:/\b(vedic astrolog\w+|jyotish\w*|panchang\w*|panchaang\w*|nakshatras?|shani|rahu|ketu|muhurat\w*|kundli)\b/i,
 astronomy:/\b(astronom\w+|exoplanets?|meteor showers?|comets?|asteroids?|space telescope|james webb|hubble|supermoon|(lunar|solar) eclipse|milky way|black holes?|supernova\w*|nebula\w*|auroras|aurora borealis|northern lights|full moon)\b/i,
 tarot:/\btarot\b/i,yoga:/\b(yoga|pranayama|asanas?)\b/i,
 meditation:/\b(meditat(ion|ing|e|ors?)|mindfulness|vipassana)\b/i,
 vedic:/\b(ekadashi|bhagavad|vedas|vedic|upanishads?|makar sankranti|maha ?shivratri|kumbh mela|magh mela|vasant panchami|diwali|navratri|holi|janmashtami|ganesh chaturthi|chhath|sanskrit)\b/i,
 'self-development':/\b(personal growth|self[- ](improvement|help|development)|(?:new|better|good|daily) habits|habit formation|journaling|procrastinat\w+|positive psychology|digital detox|willpower)\b/i};
/** Films, politics and namesakes that share a word with us. */
const NOISE=/\b(films?|godzilla|kong|monsterverse|marvel|mcu|star wars|star trek|franchise|sequel|prequel|spoilers?|showrunner|season \d+|episodes?|gameplay|video games?|playstation|xbox|nintendo|anime|manga|comics?|lego|album|movies?|actors?|actress|box office|trailer|teaser|ott|netflix|song|cms?|bjp|mlas?|mps?|congress|chief minister|governor|yogi adityanath|drown\w*|husband|accident|stampede|injured|cricket|budget|council|lok sabha|tds|recipes?|wishes|whatsapp|quotes|images|christmas meditation|jesus|gospel|holy famil\w+|predictions?|predicts?|horoscopes?|angel number|zodiac signs?|tarot (?:card )?reading|(?:driving|shopping|spending|eating) habits)\b/i;
/** Sites about films, series and games: «Supernova» there is a title, not a star. */
const SHOWS=/(?:^|\.)(?:screenrant|nerdist|collider|cbr|comicbook|movieweb|imdb|variety|deadline|hollywoodreporter|ign|gamespot|gamerant|polygon|kotaku|slashfilm|denofgeek|tvline|ew|indiewire|superherohype|comingsoon|bleedingcool|looper|digitalspy|radiotimes|rottentomatoes)\.com$/;
/** The archive holds one file: sizes are read from its directory at the end. */
export function unzip(b){
 let e=b.length-22;while(e>=0&&b.readUInt32LE(e)!==0x06054b50)e--;if(e<0)throw Error('not a zip');
 const d=b.readUInt32LE(e+16);if(b.readUInt32LE(d)!==0x02014b50)throw Error('not a zip');
 const size=b.readUInt32LE(d+20),at=b.readUInt32LE(d+42),from=at+30+b.readUInt16LE(at+26)+b.readUInt16LE(at+28);
 return inflateRawSync(b.subarray(from,from+size),{maxOutputLength:400e6});
}
export function indexRows(tsv,want=Object.values(SUBJECT)){
 const out=[];
 for(const line of tsv.split('\n')){
  const title=/<PAGE_TITLE>([^<]{15,400})<\/PAGE_TITLE>/.exec(line)?.[1];if(!title)continue;
  const text=plain(title);if(NOISE.test(text)||!want.some(re=>re.test(text)))continue;
  const [,date,,,url]=line.split('\t');if(!/^\d{14}$/.test(date)||!/^https?:/.test(url)||SHOWS.test(URL.canParse(url)?new URL(url).hostname:''))continue;
  out.push({url,title:text.replace(/\s+[|–—-]\s+[^|–—-]{2,40}$/,''),publishedAt:date.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/,'$1-$2-$3T$4:$5:$6Z')});
 }
 return out;
}
const stamp=ms=>new Date(ms).toISOString().replace(/\D/g,'').slice(0,14);
export async function worldIndex(now,{hours=72,lanes=4,fetcher=fetch,log=console.log}={}){
 const last=Math.floor(now/QUARTER)*QUARTER-QUARTER,queue=Array.from({length:hours*4},(_,i)=>last-i*QUARTER),rows=[];let ok=0,failed=0;
 await Promise.all(Array.from({length:lanes},async()=>{
  while(queue.length&&failed<20){
   const at=queue.shift();
   try{const r=await fetcher(BASE+stamp(at)+'.gkg.csv.zip',{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('HTTP '+r.status);
    const b=Buffer.from(await r.arrayBuffer());if(b.length>MAX)throw Error('file too large');rows.push(...indexRows(unzip(b).toString('utf8')));ok++;}
   catch{failed++;}
  }
 }));
 log(`world index: ${ok} files, ${failed} failed, ${rows.length} headlines on our subjects`);
 return rows;
}
