/** Three Telegram posts a day in each of our channels, by the Kyiv clock: the day in the morning, an article at midday and in the evening.
 * node --experimental-strip-types tools/social/post.mjs <state dir> <news-data dir> [09:00|13:00|19:00] [--dry] [--date=YYYY-MM-DD]
 * Without a time it stays on duty: posts what is due, waits for the next post if that is near, and leaves.
 * Texts come only from our calculations, from day.mjs and from articles already on the site. The token is never printed. */
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {cityDayMatches,cityCivilDate} from '../../apps/web/lib/panchanga-city-day.ts';
import {kyivInstant,kyivParts,shiftDate} from '../../apps/web/lib/sky/day-sky.ts';
import {EVENT_KEY,autoPath,deskItems,languagesOf,mergeDesk,timely,validArticle,validRow} from '../../apps/web/lib/auto-news.ts';
import {storyCover} from '../../apps/web/lib/news-cover.ts';
import {dayText} from './day.mjs';
import {HOLIDAYS,SPECIAL} from './special.mjs';

const SITE='https://galaxiora.com',PUBLIC=fileURLToPath(new URL('../../apps/web/public',import.meta.url));
export const CHANNELS={
 uk:{chat:'@galaxiora_ua',city:{name:'Київ',slug:'kyiv',timeZone:'Europe/Kyiv',latitude:50.4501,longitude:30.5234}},
 en:{chat:'@galaxiora_en',city:{name:'London',slug:'london',timeZone:'Europe/London',latitude:51.5074,longitude:-0.1278}}};
/** After `until` a post is skipped: a morning post in the evening and any post at night look broken. */
export const SLOTS=[{at:'09:00',until:'12:30',kind:'day'},{at:'13:00',until:'17:00',kind:'article'},{at:'19:00',until:'22:30',kind:'article',more:true}];
export const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const link=(path,kind)=>SITE+path+'?utm_source=telegram&utm_medium=social&utm_campaign='+kind;
export const kyivDate=now=>cityCivilDate(new Date(now),'Europe/Kyiv');

const pause=ms=>new Promise(r=>setTimeout(r,ms)),PAUSES=[5000,20000,60000];
/** No connection was made, so nothing can have reached the other side and it is safe to ask again. */
const UNSENT=new Set(['ENOTFOUND','EAI_AGAIN','ECONNREFUSED','ENETUNREACH','EHOSTUNREACH','UND_ERR_CONNECT_TIMEOUT']);
const codeOf=e=>{for(let x=e;x;x=x.cause??x.errors?.[0])if(typeof x.code==='string')return x.code;return '';};
export async function fetchDay(city,now,get=fetch,sleep=pause){
 for(let n=0;;n++)try{return await readDay(city,now,get);}catch(e){if(n>=PAUSES.length)throw e;await sleep(PAUSES[n]);}
}
async function readDay(city,now,get){
 const date=cityCivilDate(new Date(now),city.timeZone);
 const r=await get(SITE+'/api/v1/panchanga/day?'+new URLSearchParams({date,zone:city.timeZone,latitude:String(city.latitude),longitude:String(city.longitude)}),{signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('Panchanga API answered '+r.status);
 const day=await r.json();
 if(!cityDayMatches(day,date,city)||!day.daytimeKalas)throw Error('Panchanga API returned another day');
 return day;
}
/** Moon picture for the tithi: 1–30 from one new Moon to the next. */
export const moonCover=n=>n>=29||n<=1?'moon-new':n<=5||n>=25?'moon-hills':n<=11?'moon-first':n<=18?'moon-full':'moon-last';
export function morning(day,lang,from=Date.parse(day.sunriseUtc)){
 const uk=lang==='uk',{city}=CHANNELS[lang],t=dayText(day,lang,city,from);
 const date=new Intl.DateTimeFormat(uk?'uk-UA':'en-GB',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'}).format(new Date(day.date+'T12:00:00Z'));
 const a=(path,label)=>'<a href="'+link('/'+lang+'/'+path,'day').replace(/&/g,'&amp;')+'">'+label+'</a>';
 const lines=[esc(date[0].toUpperCase()+date.slice(1)),'<b>'+esc(t.head)+'</b>','',esc(t.body),'',...(t.when?[esc(t.when),'']:[]),esc(t.extra.text),'',
  ...(t.extra.path?[a(t.extra.path,t.extra.label)]:[]),a('horoscope',uk?'Гороскоп для вашого знака':'The horoscope for your sign')];
 return {text:lines.join('\n'),image:'/news/covers/'+(t.image||moonCover(day.sunrise.tithi.number))+'.webp',card:t.extra.card};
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
/** Topics the owner approved and the robot's own questions need no date. */
const chosen=r=>/^(approved|own):/.test(r.key||''),suitable=r=>chosen(r)||timely(r),DAY=86400000;
/** At midday the owner's topics that have just opened go first, in the evening the events of the next three days.
 * Then what opened on the site in the last day and a half, then older ones. A category seen in the last four posts waits
 * while others have something, unless its event is tomorrow. On a holiday the evening follows the holiday. Nothing repeats. */
export function choose(rows,state,now,{events=true}={}){
 const today=kyivDate(now),soon=kyivDate(now+3*DAY),used=new Set([...state.posted.map(p=>p.id),...(state.listed||[])]),recent=state.posted.slice(-4).map(p=>p.topic);
 const fresh=rows.filter(r=>validRow(r,now)&&Date.parse(r.publishedAt)<=now&&suitable(r)&&!used.has(r.id)).map(r=>({r,days:eventDays(r)})).filter(({r,days})=>{
  if(/last evening of december/i.test(r.en.title))return today.endsWith('-12-31');
  if(season(r)&&!(today.endsWith('-12-31')||today.slice(5)<='01-02'||today.slice(5,7)==='12'))return false;
  return chosen(r)||!days.length||days.at(-1)>today||today.endsWith('-12-31')&&days.at(-1)===today;
 });
 const near=fresh.filter(x=>x.days.some(d=>d>today&&d<=soon||d===today&&today.endsWith('-12-31'))||/last evening of december/i.test(x.r.en.title));
 const other=list=>list.filter(x=>!recent.includes(x.r.topic)),young=r=>now-Date.parse(r.publishedAt)<1.5*DAY,next=kyivDate(now+DAY);
 const owner=other(fresh.filter(x=>young(x.r)&&x.r.key?.startsWith('approved:'))),last=near.filter(x=>x.days.some(d=>d===next||d===today));
 const holiday=HOLIDAYS[today.slice(5)],feast=holiday?fresh.filter(x=>holiday.test(x.r.en.title+' '+x.r.en.lead)):[];
 const pool=[...(events?[feast,last,other(near),owner]:[owner,last,other(near)]),other(fresh),fresh].find(l=>l.length)||[];
 return pool.map(x=>x.r).sort((a,b)=>Number(young(b))-Number(young(a))||b.publishedAt.localeCompare(a.publishedAt))[0]||null;
}
/** Up to three more headlines of the day for the evening post, one from a category. */
export function alsoToday(rows,state,now,id){
 const used=new Set([id,...state.posted.map(p=>p.id),...(state.listed||[])]),seen=new Set([rows.find(r=>r.id===id)?.topic]);
 return rows.filter(r=>validRow(r,now)&&Date.parse(r.publishedAt)<=now&&now-Date.parse(r.publishedAt)<DAY&&suitable(r)&&!used.has(r.id))
  .sort((a,b)=>Number(chosen(b))-Number(chosen(a))||b.publishedAt.localeCompare(a.publishedAt)).filter(r=>!seen.has(r.topic)&&seen.add(r.topic)).slice(0,3);
}
/** Words a newcomer does not know: a paragraph or a link with one of them stays on the site. */
const JARGON=/тітхі|накшатр|панчанг|аянамш|уттараян|санкранті|екадаш|джйотіш|шавасан|прадош|рікта|лагн|асцендент|секстил|тригон|квадрат[іу] з|tithi|nakshatra|panchang|ayanamsh|uttarayan|sankranti|ekadashi|jyotish|savasana|pradosha|ascendant|sextile/i;
export function article(a,lang,more=[]){
 const uk=lang==='uk',x=a[lang],href=(path,kind)=>link(path,kind).replace(/&/g,'&amp;'),out=['<b>'+esc(x.title)+'</b>','',esc(x.lead),''];
 const tool=a.links.find(l=>!JARGON.test(l.label[lang])),tail=more.reduce((n,r)=>n+r[lang].title.length+3,0)+(tool?.label[lang].length||0)+60;
 let left=Math.min(420,1000-x.title.length-x.lead.length-tail);
 for(const p of x.sections[0].paragraphs){if(p.length>left||JARGON.test(p))break;out.push(esc(p),'');left-=p.length+2;}
 out.push('<a href="'+href(autoPath(a,lang),'article')+'">'+(uk?'Читати статтю':'Read the article')+'</a>');
 if(tool)out.push('<a href="'+href('/'+lang+'/'+tool.path,'article')+'">'+esc(tool.label[lang])+'</a>');
 if(more.length)out.push('',uk?'Ще сьогодні на сайті:':'Also new today:',...more.map(r=>'• <a href="'+href(autoPath(r,lang),'more')+'">'+esc(r[lang].title)+'</a>'));
 const cover=storyCover({id:a.id,topic:a.topic,titleEn:a.en.title});
 return {text:out.join('\n'),image:cover.src,card:cover.cards?.[0]};
}

/** A post written by hand for this date and time, or null. */
export function special(date,at,lang){
 const x=SPECIAL[date+' '+at];if(!x)return null;
 return {text:x[lang]+'\n\n<a href="'+link('/'+lang+'/'+x.path,'holiday').replace(/&/g,'&amp;')+'">'+esc(x.label[lang])+'</a>',file:fileURLToPath(new URL('./pictures/'+x.picture,import.meta.url)),image:x.picture};
}
/** Repeats only what Telegram certainly did not take: no connection, or its own answer to wait. After a broken answer the post
 * may already be in the channel, so it is left to the next run. */
export function telegram(token,get=fetch,sleep=pause){
 return async(chat,post,photo)=>{
  for(let n=0;;n++){
   const form=new FormData(),more=n<PAUSES.length;
   form.set('chat_id',chat);form.set('caption',post.text);form.set('parse_mode','HTML');
   form.set('photo',new Blob([photo],{type:'image/jpeg'}),'galaxiora.jpg');
   let r;try{r=await get('https://api.telegram.org/bot'+token+'/sendPhoto',{method:'POST',body:form,signal:AbortSignal.timeout(60000)});}
   catch(e){const code=codeOf(e);if(more&&UNSENT.has(code)){await sleep(PAUSES[n]);continue;}throw Error('Telegram: '+e.name+(/^[A-Z_]+$/.test(code)?' '+code:''));}
   const body=await r.json().catch(()=>({}));
   if(body.ok)return body.result.message_id;
   const wait=Number(body.parameters?.retry_after);
   if(more&&body.error_code===429&&wait>0&&wait<=120){await sleep(wait*1000);continue;}
   throw Error('Telegram: '+String(body.description||r.status).replaceAll(token,'***'));
  }
 };
}
export function picture(post){
 if(post.file)return readFileSync(post.file);
 const out=join(mkdtempSync(join(tmpdir(),'social-')),'post.jpg');
 execFileSync('python3',[fileURLToPath(new URL('./picture.py',import.meta.url)),join(PUBLIC,post.image),out,...(post.card?[join(PUBLIC,post.card)]:[])]);
 return readFileSync(out);
}
/** The site decides: what was taken down or barred there is not posted, and a corrected text is taken from the site.
 * Without its answer no article goes out. 404 means a site without the news desk yet. */
export async function askDesk(get=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms))){
 for(let i=0;;i++){
  try{
   const r=await get(SITE+'/api/v1/news-desk/public',{signal:AbortSignal.timeout(20000)});
   if(r.status===404)return [];
   if(!r.ok)throw Error('answer '+r.status);
   return deskItems(await r.json());
  }catch(e){if(i===2)throw Error('The site did not say which articles are open, so none is posted: '+e.message);await sleep(20000);}
 }
}
export async function deskArticle(id,get=fetch){
 const r=await get(SITE+'/api/v1/news-desk/public/'+id,{signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('Article '+id+' is not open on the site');
 return r.json();
}
/** Rows of the branch with the site's decisions on top, only those allowed in Telegram. */
export function allowedRows(rows,desk){
 const barred=new Set(desk.filter(x=>x.show&&!x.telegram).map(x=>x.id));
 return mergeDesk(rows,desk).filter(r=>!barred.has(r.id));
}
const EMPTY={v:1,posted:[],listed:[],sent:{}};
const load=dir=>{const f=join(dir,'telegram.json');return {...structuredClone(EMPTY),...(existsSync(f)?JSON.parse(readFileSync(f,'utf8')):{})};};
const keyOf=(date,slot,lang)=>date+' '+slot.at+' '+lang;
/** `sent` marks each post of each channel, so a second run on the same day adds nothing. */
export async function run({dir,news,slot,now=Date.now(),send,day=fetchDay,render=picture,log=console.log,saved=()=>{},desk=askDesk,fromSite=deskArticle}){
 const state=load(dir),today=kyivDate(now),save=()=>{writeFileSync(join(dir,'telegram.json'),JSON.stringify(state,null,1)+'\n');saved();};
 const own=!!special(today,slot.at,'uk');
 const stories={},more={},texts=new Map();let failed=0;
 if(slot.kind==='article'&&!own&&Object.keys(CHANNELS).some(l=>!state.sent[keyOf(today,slot,l)])){
  const decisions=await desk(),rows=allowedRows(JSON.parse(readFileSync(join(news,'index.json'),'utf8')).items,decisions),site=new Set(decisions.map(x=>x.id));
  // Both channels share one article; a text in one language leaves the other channel to choose its own.
  for(const lang of Object.keys(CHANNELS)){
   const mine=rows.filter(r=>languagesOf(r).includes(lang)),already=state.posted.find(p=>p.date===today&&p.slot===slot.at&&(!p.lang||p.lang===lang)&&mine.some(r=>r.id===p.id));
   const shared=Object.values(stories).find(x=>x&&languagesOf(x).includes(lang)),id=already?.id||shared?.id||choose(mine,state,now,{events:!!slot.more})?.id;
   if(!id){log('No suitable article for '+slot.at+' '+lang+'.');continue;}
   if(!texts.has(id))texts.set(id,site.has(id)?await fromSite(id):JSON.parse(readFileSync(join(news,'articles',id+'.json'),'utf8')));
   if(!validArticle(texts.get(id),now)||texts.get(id).id!==id)throw Error('Article '+id+' did not pass the site check');
   stories[lang]=texts.get(id);
   if(slot.more)more[lang]=already?mine.filter(r=>already.more?.includes(r.id)):alsoToday(mine,state,now,id);
  }
 }
 for(const lang of Object.keys(CHANNELS)){
  const key=keyOf(today,slot,lang),story=stories[lang],list=more[lang]||[];if(state.sent[key]||slot.kind==='article'&&!own&&!story)continue;
  try{
   const post=own?special(today,slot.at,lang):story?article(story,lang,list):morning(await day(CHANNELS[lang].city,now),lang,now),photo=render(post);
   const id=send?await send(CHANNELS[lang].chat,post,photo):0;
   log((send?'Posted ':'DRY ')+CHANNELS[lang].chat+' '+id+'\n'+(send?'':post.text+'\n['+post.image+(post.card?' + '+post.card:'')+']\n'));
   if(send){state.sent[key]=id;
    if(story&&!state.posted.some(p=>p.id===story.id)){state.posted.push({id:story.id,topic:story.topic,date:today,slot:slot.at,...(languagesOf(story).length<2?{lang}:{}),more:list.map(r=>r.id)});state.listed=[...state.listed,...list.map(r=>r.id)].slice(-300);}
    state.sent=Object.fromEntries(Object.entries(state.sent).slice(-60));save();}
  }catch(e){failed=1;log('::error title=Telegram::'+CHANNELS[lang].chat+': '+e.message);}
 }
 return failed;
}
const instant=(date,time)=>kyivInstant(date,Number(time.slice(0,2)))+Number(time.slice(3))*60000;
/** What to do at this moment: posts that are due and unsent, and the moment of the next one. */
export function duty(sent,now){
 const today=kyivDate(now),time=kyivParts(now).time,open=s=>Object.keys(CHANNELS).some(l=>!sent[keyOf(today,s,l)]);
 const next=SLOTS.find(s=>s.at>time);
 return {due:SLOTS.filter(s=>s.at<=time&&time<s.until&&open(s)),next:next?instant(today,next.at):instant(shiftDate(today,1),SLOTS[0].at)};
}
/** GitHub starts a schedule five to ten hours late, so runs are started early and wait here for the right minute, five hours at most. */
export async function attend({clock=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),wait=5*3600000,refresh=()=>{},log=console.log,...o}){
 const leave=clock()+wait,tried=new Set();let failed=0;
 for(;;){
  const {due,next}=duty(load(o.dir).sent,clock()),slot=due.find(s=>!tried.has(kyivDate(clock())+s.at));
  if(slot){tried.add(kyivDate(clock())+slot.at);refresh();
   try{failed|=await run({...o,slot,now:clock(),log});}catch(e){failed=1;log('::error title=Telegram::'+e.message);}
   continue;}
  if(next>leave){log('The next post is at '+new Date(next).toISOString()+', another run will take it.');return failed;}
  log('Waiting until '+new Date(next).toISOString());await sleep(Math.max(1000,next-clock()));
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [dir,news,at]=process.argv.slice(2).filter(x=>!x.startsWith('--')),dry=process.argv.includes('--dry'),token=(process.env.TELEGRAM_BOT_TOKEN||'').trim();
 const date=process.argv.find(x=>x.startsWith('--date='))?.slice(7),slot=SLOTS.find(s=>s.at===at);
 if(at&&!slot||date&&!(dry&&slot)){console.error('A time is '+SLOTS.map(s=>s.at).join(', ')+'; --date needs --dry and a time.');process.exit(2);}
 if(!dry&&!token){console.log('::error title=Telegram::TELEGRAM_BOT_TOKEN is missing');process.exit(1);}
 const branch=(...a)=>execFileSync('bash',[fileURLToPath(new URL('../news-writer/data-branch.sh',import.meta.url)),...a],{stdio:'inherit',env:{...process.env,DATA_BRANCH:'social-data'}});
 const o={dir,news,send:dry?null:telegram(token),saved:()=>{if(process.env.GITHUB_ACTIONS)branch('save','Telegram '+new Date().toISOString().slice(0,16));}};
 if(slot)process.exitCode=await run({...o,slot,now:date?instant(date,at):Date.now()});
 else if(dry)for(const s of SLOTS)process.exitCode|=await run({...o,slot:s,now:instant(kyivDate(Date.now()),s.at)});
 else process.exitCode=await attend({...o,refresh:()=>{execFileSync('git',['-C',news,'fetch','--quiet','--depth=1','origin','news-data']);execFileSync('git',['-C',news,'reset','--quiet','--hard','FETCH_HEAD']);}});
}
