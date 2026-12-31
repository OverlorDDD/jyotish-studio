/** Two Telegram posts a day in each of our channels: the Panchanga in the morning, an article in the evening.
 * node --experimental-strip-types tools/social/post.mjs <state dir> <news-data dir> morning|evening [--dry]
 * Texts come only from our calculations and from articles already on the site. The token is never printed. */
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {cityClock,cityDayMatches,cityCivilDate,cityLimbAt} from '../../apps/web/lib/panchanga-city-day.ts';
import {hourPlan} from '../../apps/web/lib/panchanga-today.ts';
import {EVENT_KEY,autoPath,timely,validArticle,validRow} from '../../apps/web/lib/auto-news.ts';
import {storyCover} from '../../apps/web/lib/news-cover.ts';

const SITE='https://galaxiora.com',PUBLIC=fileURLToPath(new URL('../../apps/web/public',import.meta.url));
export const CHANNELS={
 uk:{chat:'@galaxiora_ua',city:{name:'Київ',slug:'kyiv',timeZone:'Europe/Kyiv',latitude:50.4501,longitude:30.5234}},
 en:{chat:'@galaxiora_en',city:{name:'London',slug:'london',timeZone:'Europe/London',latitude:51.5074,longitude:-0.1278}}};
export const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const link=(path,kind)=>SITE+path+'?utm_source=telegram&utm_medium=social&utm_campaign='+kind;
export const kyivDate=now=>cityCivilDate(new Date(now),'Europe/Kyiv');

export async function fetchDay(city,now,get=fetch){
 const date=cityCivilDate(new Date(now),city.timeZone);
 const r=await get(SITE+'/api/v1/panchanga/day?'+new URLSearchParams({date,zone:city.timeZone,latitude:String(city.latitude),longitude:String(city.longitude)}),{signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('Panchanga API answered '+r.status);
 const day=await r.json();
 if(!cityDayMatches(day,date,city)||!day.daytimeKalas)throw Error('Panchanga API returned another day');
 return day;
}
/** Moon picture for the tithi: 1–30 from one new Moon to the next. */
export const moonCover=n=>n>=29||n<=1?'moon-new':n<=5||n>=25?'moon-hills':n<=11?'moon-first':n<=18?'moon-full':'moon-last';
export function morning(day,lang){
 const uk=lang==='uk',c=CHANNELS[lang].city,clock=t=>cityClock(new Date(t).toISOString(),c.timeZone,lang),span=(a,b)=>clock(a)+'–'+clock(b);
 const rise=Date.parse(day.sunriseUtc),tithi=cityLimbAt(day,'tithi',rise,lang),nak=cityLimbAt(day,'nakshatra',rise,lang);
 const limb=x=>esc(x.value)+(x.until?(uk?' до ':' until ')+x.until:'');
 const good=hourPlan(day,Date.parse(day.sunsetUtc)).filter(p=>(p.q==='best'||p.q==='good')&&p.endMs-p.startMs>=20*60000)
  .reduce((a,p)=>{const l=a.at(-1);if(l&&l.endMs===p.startMs)l.endMs=p.endMs;else a.push({...p});return a;},[]).slice(0,4);
 const rahu=day.daytimeKalas.rahuKalam;
 const date=new Intl.DateTimeFormat(uk?'uk-UA':'en-GB',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'}).format(new Date(day.date+'T12:00:00Z'));
 const lines=['<b>'+(uk?'Панчанга: ':'Panchanga: ')+esc(date)+', '+c.name+'</b>','',
  (uk?'Місячний день: ':'Lunar day: ')+limb(tithi),(uk?'Місяць у накшатрі: ':'The Moon is in: ')+limb(nak),
  (uk?'Сонце: схід ':'Sun: rises ')+clock(day.sunriseUtc)+(uk?', захід ':', sets ')+clock(day.sunsetUtc),'',
  ...(good.length?[(uk?'Добрі години для починань: ':'Good hours to begin something: ')+good.map(p=>span(p.startMs,p.endMs)).join(', ')]:[]),
  (uk?'Раху-кала: ':'Rahu Kalam: ')+span(rahu.fromUtc,rahu.untilUtc)+(uk?'. За традицією, нового тоді не починають.':'. Tradition begins nothing new then.'),'',
  '<a href="'+link('/'+lang+'/panchanga','panchanga').replace(/&/g,'&amp;')+'">'+(uk?'Години для вашого міста':'Hours for your city')+'</a>'];
 return {text:lines.join('\n'),image:'/news/covers/'+moonCover(tithi.number)+'.webp'};
}

const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
/** The days an article talks about: the day of its event, and the dates in its English title and lead. */
export function eventDays(a){
 const t=(a.en.title+' '+a.en.lead).toLowerCase(),at=new Date(a.publishedAt),out=[EVENT_KEY.exec(a.key||'')?.[1]].filter(Boolean);
 for(const m of t.matchAll(new RegExp('(\\d{1,2}) ('+MONTHS.join('|')+')(?: (\\d{4}))?','g'))){
  let year=Number(m[3])||at.getUTCFullYear();const month=MONTHS.indexOf(m[2]);
  if(!m[3]&&month<at.getUTCMonth()-1)year++;
  out.push(new Date(Date.UTC(year,month,Number(m[1]))).toISOString().slice(0,10));
 }
 if(/last evening of december/.test(t))out.push(at.getUTCFullYear()+'-12-31');
 return out.sort();
}
const season=a=>/new year|last evening of december/i.test(a.en.title+' '+a.en.lead);
/** Only news and dated columns: an evening without them stays without an article.
 * Near events first, then the newest article on a topic the channel has not just seen. */
export function choose(rows,state,now){
 const today=kyivDate(now),soon=kyivDate(now+3*86400000),used=new Set(state.posted.map(p=>p.id)),recent=state.posted.slice(-3).map(p=>p.topic);
 const fresh=rows.filter(r=>validRow(r,now)&&timely(r)&&!used.has(r.id)).map(r=>({r,days:eventDays(r)})).filter(({r,days})=>{
  if(/last evening of december/i.test(r.en.title))return today.endsWith('-12-31');
  if(season(r)&&!(today.endsWith('-12-31')||today.slice(5)<='01-02'||today.slice(5,7)==='12'))return false;
  return !days.length||days.at(-1)>today;
 });
 const near=fresh.filter(x=>x.days.some(d=>d>today&&d<=soon)||/last evening of december/i.test(x.r.en.title));
 const pool=near.length?near:fresh.filter(x=>!recent.includes(x.r.topic)).length?fresh.filter(x=>!recent.includes(x.r.topic)):fresh;
 return pool.map(x=>x.r).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt))[0]||null;
}
export function evening(a,lang){
 const uk=lang==='uk',x=a[lang],out=['<b>'+esc(x.title)+'</b>','',esc(x.lead),''];
 let left=1000-x.title.length-x.lead.length-40;
 for(const p of x.sections[0].paragraphs){if(p.length>Math.min(left,480))break;out.push(esc(p),'');left-=p.length+2;}
 out.push('<a href="'+link(autoPath(a,lang),'article').replace(/&/g,'&amp;')+'">'+(uk?'Читати далі':'Read on')+'</a>');
 const cover=storyCover({id:a.id,topic:a.topic,titleEn:a.en.title});
 return {text:out.join('\n'),image:cover.src,card:cover.cards?.[0]};
}

export function telegram(token,get=fetch){
 return async(chat,post,photo)=>{
  const form=new FormData();
  form.set('chat_id',chat);form.set('caption',post.text);form.set('parse_mode','HTML');
  form.set('photo',new Blob([photo],{type:'image/jpeg'}),'galaxiora.jpg');
  let r;try{r=await get('https://api.telegram.org/bot'+token+'/sendPhoto',{method:'POST',body:form,signal:AbortSignal.timeout(60000)});}
  catch(e){throw Error('Telegram: '+e.name);}
  const body=await r.json().catch(()=>({}));
  if(!body.ok)throw Error('Telegram: '+String(body.description||r.status).replaceAll(token,'***'));
  return body.result.message_id;
 };
}
export function picture(post){
 const out=join(mkdtempSync(join(tmpdir(),'social-')),'post.jpg');
 execFileSync('python3',[fileURLToPath(new URL('./picture.py',import.meta.url)),join(PUBLIC,post.image),out,...(post.card?[join(PUBLIC,post.card)]:[])]);
 return readFileSync(out);
}
const EMPTY={v:1,posted:[],sent:{}};
/** `sent` marks each slot of each channel, so a second run on the same day adds nothing. */
export async function run({dir,news,slot,now=Date.now(),send,day=fetchDay,render=picture,log=console.log}){
 const file=join(dir,'telegram.json'),state=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):structuredClone(EMPTY),today=kyivDate(now);
 const save=()=>writeFileSync(file,JSON.stringify(state,null,1)+'\n');
 let article=null,failed=0;
 if(slot==='evening'){
  const already=state.posted.find(p=>p.date===today),rows=JSON.parse(readFileSync(join(news,'index.json'),'utf8')).items;
  const id=already?.id||choose(rows,state,now)?.id;
  if(!id){log('No suitable article today.');return 0;}
  article=JSON.parse(readFileSync(join(news,'articles',id+'.json'),'utf8'));
  if(!validArticle(article,now))throw Error('Article '+id+' did not pass the site check');
 }
 for(const lang of Object.keys(CHANNELS)){
  const key=today+' '+slot+' '+lang;if(state.sent[key])continue;
  try{
   const post=article?evening(article,lang):morning(await day(CHANNELS[lang].city,now),lang),photo=render(post);
   const id=send?await send(CHANNELS[lang].chat,post,photo):0;
   log((send?'Posted ':'DRY ')+CHANNELS[lang].chat+' '+id+'\n'+(send?'':post.text+'\n['+post.image+(post.card?' + '+post.card:'')+']\n'));
   if(send){state.sent[key]=id;if(article&&!state.posted.some(p=>p.id===article.id))state.posted.push({id:article.id,topic:article.topic,date:today});save();}
  }catch(e){failed=1;log('::error title=Telegram::'+CHANNELS[lang].chat+': '+e.message);}
 }
 state.sent=Object.fromEntries(Object.entries(state.sent).slice(-60));if(send)save();
 return failed;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [dir,news,slot]=process.argv.slice(2),dry=process.argv.includes('--dry'),token=(process.env.TELEGRAM_BOT_TOKEN||'').trim();
 if(!['morning','evening'].includes(slot)){console.error('morning or evening?');process.exit(2);}
 if(!dry&&!token){console.log('::error title=Telegram::TELEGRAM_BOT_TOKEN is missing');process.exit(1);}
 process.exitCode=await run({dir,news,slot,send:dry?null:telegram(token)});
}
