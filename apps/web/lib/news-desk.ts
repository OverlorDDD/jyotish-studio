/** Shared by the news editor and its tests: dates by the Kyiv clock and plain words for the server's answers. */
import type {NewsLocale,NewsTopic} from './news-public.ts';
export type DeskText={title:string;lead:string;body:string};
export type DeskSource={title:string;url:string;publisher?:string};
export type DeskDocument={topic:NewsTopic;texts:Partial<Record<NewsLocale,DeskText>>;sources:DeskSource[];cover?:string;ai:boolean};
export type DeskTab='site'|'planned'|'drafts'|'off';
export type DeskStory={id:string;origin:'site'|'branch';status:'DRAFT'|'REVIEW'|'LIVE'|'HIDDEN';tab:DeskTab;openAt:number;shownAt:string|null;visible:boolean;indexable:boolean;telegram:boolean;edited:boolean;ai:boolean;robot:boolean;mine:boolean;
 topic:NewsTopic;languages:NewsLocale[];texts:Partial<Record<NewsLocale,{title:string;lead:string}>>;address:Partial<Record<NewsLocale,string>>;rubric:{uk:string;en:string}|null;kind:'news'|'rubric';key?:string;revision:number;reads?:number};
export type DeskOpen=DeskStory&{document:DeskDocument;links:{path:string;label:{uk:string;en:string}}[]};
const parts=(ms:number)=>Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Kyiv',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date(ms)).map(p=>[p.type,p.value]));
export const kyivFields=(ms:number)=>{const p=parts(ms);return {date:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute};};
/** The moment of a Kyiv wall clock reading, summer time included. Null for an impossible or empty one. */
export function kyivMoment(date:string,time:string):number|null{
 if(!/^\d{4}-\d\d-\d\d$/.test(date)||!/^\d\d:\d\d$/.test(time))return null;
 const wall=Date.parse(date+'T'+time+':00Z');if(!Number.isFinite(wall))return null;
 for(const hours of [2,3]){const ms=wall-hours*3600_000,f=kyivFields(ms);if(f.date===date&&f.time===time)return ms;}
 return null;
}
export function dayWord(ms:number,now:number,uk:boolean){
 const f=kyivFields(ms),at=uk?' о ':' at ';
 const day=Math.round((Date.parse(f.date)-Date.parse(kyivFields(now).date))/86400_000);
 const name=day===0?(uk?'сьогодні':'today'):day===1?(uk?'завтра':'tomorrow'):new Intl.DateTimeFormat(uk?'uk-UA':'en-GB',{timeZone:'Europe/Kyiv',day:'numeric',month:'long'}).format(new Date(ms));
 return name+at+f.time;
}
const WORDS:[RegExp,string,string][]=[
 [/title is required/,'Напишіть заголовок.','Write a headline.'],
 [/title is longer/,'Заголовок задовгий: до 130 знаків.','The headline is too long: up to 130 characters.'],
 [/lead is longer/,'Вступ задовгий: до 400 знаків.','The introduction is too long: up to 400 characters.'],
 [/body is longer/,'Текст задовгий: до 30 000 знаків.','The text is too long: up to 30,000 characters.'],
 [/lead and body are required \(uk\)/,'Перед публікацією додайте вступ і текст українською.','Add the Ukrainian introduction and text first.'],
 [/lead and body are required \(en\)/,'Перед публікацією додайте вступ і текст англійською.','Add the English introduction and text first.'],
 [/source url/,'Посилання на джерело має починатися з https://','A source link must start with https://'],
 [/another window|another status/,'Цю новину вже змінили в іншому вікні. Скопіюйте свій текст і відкрийте її зі списку ще раз.','This story was changed in another window. Copy your text and open it from the list again.'],
 [/time in the future/,'Виберіть час у майбутньому.','Choose a time in the future.'],
 [/within a year/,'Виберіть дату в межах року.','Choose a date within a year.'],
 [/Too many new stories/,'За добу можна створити до 30 новин.','Up to 30 new stories a day.'],
 [/not available at the moment/,'Текст зараз не завантажується. Спробуйте за хвилину.','The text does not load right now. Try again in a minute.'],
 [/Only the administrator/,'Це може зробити лише адміністратор.','Only the administrator may do this.']];
export const deskError=(e:unknown,uk:boolean)=>{const t=e instanceof Error?e.message:String(e),w=WORDS.find(([re])=>re.test(t));return w?w[uk?1:2]:t;};
