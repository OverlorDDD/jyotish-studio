/** Four roles, one model interface: author, editor, critic, translator. The key travels only
 * in a header and never reaches logs. The rules live in EDITOR.md, in the owner's language. */
import {readFileSync} from 'node:fs';
import {SAMPLE_EN} from './samples.mjs';
import {textOf} from './gate.mjs';
const str={type:'string'},list=items=>({type:'array',items}),obj=p=>({type:'object',properties:p,required:Object.keys(p)});
export const PIECE=obj({title:str,lead:str,sections:list(obj({heading:str,paragraphs:list(str)}))});
export const VERDICT=obj({unsupported:list(obj({quote:str,why:str})),weak:list(obj({quote:str,fix:str})),concrete:{type:'integer'},useful:{type:'integer'},natural:{type:'integer'},fresh:{type:'integer'}});
export const RULES=readFileSync(new URL('./EDITOR.md',import.meta.url),'utf8');
const show=a=>`ЗАГОЛОВОК: ${a.title}\nВСТУП: ${a.lead}\n`+a.sections.map(s=>`## ${s.heading}\n${s.paragraphs.join('\n')}`).join('\n');
/** Different builds, so that a week of columns does not look like one form filled in seven times. */
export const FORMS=[
 'Почніть із найдивнішої деталі. Три розділи: деталь, пояснення, що з цим робити. Останній розділ удвічі коротший за перший.',
 'Побудуйте статтю як відповідь на одне запитання, яке справді ставлять люди. Запитання винесіть у заголовок, відповідь дайте вже у вступі. Два або три розділи.',
 'Почніть із поширеної помилки або хибного уявлення, далі як насправді. Два розділи, другий довший.',
 'Коротка колонка: два розділи, разом 200–260 слів. Кожне речення несе факт або пораду.',
 'Поставте поруч два випадки з різними наслідками й поясніть різницю. Три розділи, середній найдовший.'];
export const prompts={
 write:(b,{form='',titles=[]}={})=>[
  b.kind==='news'?'ЗАВДАННЯ: новина за кількома незалежними повідомленнями. Перше речення: хто, що і де зробив. Далі найцікавіша подробиця, як це з’ясували, чого ще не знають. Назвіть, хто повідомив. 230–420 слів, 2–3 розділи. Без астрології.':
   `ЗАВДАННЯ: колонка «${b.rubric.uk}», 200–420 слів. ${b.angle}\nФОРМА: ${form}`,
  b.day?`Стаття про ${b.day.uk}.`:'',titles.length?'Недавні заголовки, не повторюйте їхню будову:\n- '+titles.join('\n- '):'',
  b.sample?'ЗРАЗОК ТОНУ (про інше; слів, образів і будови не беріть):\n'+show(b.sample):'','ФАКТИ:\n'+b.facts,
  'Спершу подумки оберіть одну думку, заради якої людина дочитає. Потім напишіть статтю українською. Перечитайте вголос і виправте все, чого жива людина не сказала б.'].filter(Boolean).join('\n\n'),
 edit:(b,a,notes)=>['ЗАВДАННЯ: ви редактор. Виправте кожне зауваження й поверніть усю статтю. Вдале не чіпайте. Не замінюйте одне порожнє слово іншим: викиньте речення або скажіть, що саме відбувається. Нових фактів не додавайте.',
  'ЗАУВАЖЕННЯ:\n- '+notes.join('\n- '),'СТАТТЯ:\n'+show(a),'ФАКТИ:\n'+b.facts].join('\n\n'),
 judge:(b,a)=>['ЗАВДАННЯ: ви прискіпливий головний редактор, статтю писав не ви. Звірте кожне твердження з ФАКТАМИ.',
  'unsupported: дослівні цитати, де є ім’я, число, дата, подія, властивість чи наслідок, яких немає у ФАКТАХ і які з них не випливають. Побутова порада чи приклад без видуманих подробиць це не порушення. Якщо все гаразд, порожній список.',
  'weak: до чотирьох дослівних цитат найслабших речень (порожні, штучні, незграбні українською, нелогічні) і як виправити.',
  'Оцінки від 1 до 10, де 7 означає «друкую без сорому», а 5 «звичайний текст від машини»: concrete (конкретність), useful (чи дізнався читач щось корисне), natural (чи так говорить освічений українець), fresh (чи є думка або деталь, яку захочеться переказати).',
  'СТАТТЯ:\n'+show(a),'ФАКТИ:\n'+b.facts].join('\n\n'),
 english:(b,a)=>['TASK: write the English version of this Ukrainian article for a British or American reader. Same facts, same order of ideas, same length. Retell it the way a good English columnist would; do not translate word for word. Contractions are fine. Plain verbs: is, has, does. No «not just X but Y», no triads for rhythm, no moral at the end, no words like energy, harmony, journey, embrace, gentle. Names of cards, stars and poses as in the FACTS. Add nothing.',
  'VOICE SAMPLE (other subject, do not reuse):\n'+show(SAMPLE_EN),'ARTICLE:\n'+show(a),'FACTS:\n'+b.facts].join('\n\n'),
 editEn:(b,a,notes)=>['TASK: you are the desk editor. Fix every remark and return the whole English article. Leave good sentences alone, add no facts.','REMARKS:\n- '+notes.join('\n- '),'ARTICLE:\n'+show(a),'FACTS:\n'+b.facts].join('\n\n')};
export class QuotaError extends Error{}
const THINK={write:'high',edit:'medium',judge:'medium',english:'low',editEn:'low'};
export async function ask(role,args,{key,model,fetcher=fetch}){
 const r=await fetcher('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},signal:AbortSignal.timeout(180000),
  body:JSON.stringify({systemInstruction:{parts:[{text:RULES}]},contents:[{role:'user',parts:[{text:prompts[role](...args)}]}],generationConfig:{maxOutputTokens:16384,thinkingConfig:{thinkingLevel:THINK[role]},responseMimeType:'application/json',responseJsonSchema:role==='judge'?VERDICT:PIECE}})});
 if(r.status===429)throw new QuotaError('Gemini limit reached');
 if(!r.ok)throw Error('Gemini HTTP '+r.status);
 const data=await r.json(),text=data?.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('')||'';
 let value=null;try{value=JSON.parse(text);}catch{/* the gate reports the wrong structure */}
 return {value,tokens:Number(data?.usageMetadata?.totalTokenCount)||0};
}
/** Only complaints that quote the text really count; an invented quote is the critic's mistake. */
export function verdict(v,a){
 const text=textOf(a).replace(/\s+/g,' '),real=x=>typeof x?.quote==='string'&&x.quote.trim().length>7&&text.includes(x.quote.trim().replace(/\s+/g,' ').replace(/^[«"“]|[»"”.]$/g,''));
 if(!v||!Array.isArray(v.unsupported)||!Array.isArray(v.weak))return null;
 const marks=['concrete','useful','natural','fresh'].map(k=>Number(v[k])||0);
 return {marks,low:Math.min(...marks),lies:v.unsupported.filter(real).map(x=>`uk: цього немає у фактах: «${x.quote.slice(0,160)}»`),weak:v.weak.filter(real).slice(0,4).map(x=>`uk: слабке місце «${x.quote.slice(0,160)}»: ${String(x.fix||'').slice(0,200)}`)};
}
