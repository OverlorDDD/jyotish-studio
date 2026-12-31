/** Four roles, one model interface: author, editor, critic, translator. The key travels only
 * in a header and never reaches logs. The rules live in EDITOR.md, in the owner's language. */
import {readFileSync} from 'node:fs';
import {SAMPLE_EN} from './samples.mjs';
import {textOf} from './gate.mjs';
const str={type:'string'},list=items=>({type:'array',items}),obj=p=>({type:'object',properties:p,required:Object.keys(p)});
export const PIECE=obj({title:str,lead:str,sections:list(obj({heading:str,paragraphs:list(str)}))});
export const CHANGES=obj({changes:list(obj({quote:str,text:str}))});
export const VERDICT=obj({claims:list(obj({quote:str,kind:{type:'string',enum:['fact','advice','example']},text:str})),weak:list(obj({quote:str,text:str})),concrete:{type:'integer'},useful:{type:'integer'},natural:{type:'integer'},fresh:{type:'integer'}});
const int={type:'integer'};
export const IDEAS=obj({ideas:list(obj({pack:int,title:str,angle:str}))}),TITLES=obj({titles:list(obj({uk:str,en:str}))}),OPEN=obj({marks:list(obj({n:int,clear:int,open:int}))}),HONEST=obj({marks:list(obj({n:int,honest:int}))});
/** The owner's own verdicts of 31 December 2026: they set the scale for topics and headlines. */
export const TASTE={good:['Ви Лев, а зовсім не схожі на Лева? Можливо, річ у Місяці','Що подарувати Козорогу, який каже «мені нічого не треба»','Чому вам знову випадає та сама карта Таро','День уже довшає. Чому ж уранці досі так темно?','Як сердиться кожен знак і кого краще не чіпати','Не спиться? Дихайте так п’ять хвилин'],
 bad:['Чому в чотках саме 108 намистин','Кішка й корова: спина прокидається по одному хребцю','Перлина на долоні зодчого: як Чітра формує 1 січня','Безплатна йога у парках та громадських пунктах','Десята місячна доба: дхарма, суддя Яма та робота з інструментами','Звук води у чашці: п’ять хвилин тиші']};
export const RULES=readFileSync(new URL('./EDITOR.md',import.meta.url),'utf8');
const show=a=>`ЗАГОЛОВОК: ${a.title}\nВСТУП: ${a.lead}\n`+a.sections.map(s=>`## ${s.heading}\n${s.paragraphs.join('\n')}`).join('\n');
/** Different builds, so that a week of columns does not look like one form filled in seven times.
 * None of them asks for an invented person or case: the facts have to be enough. */
export const FORMS=[
 'Відкрийте статтю конкретною деталлю з фактів (без слова «найдивніше»). Далі поясніть її й скажіть, що з цим робити. Три розділи, останній найкоротший.',
 'Заголовок ставить запитання, яке справді ставлять люди, вступ одразу відповідає. Далі два розділи з подробицями.',
 'Коротка колонка з двох розділів. Кожне речення несе факт або пораду.',
 'Два розділи: що робити і чого не робити. У кожному поясніть чому, спираючись на факти.'];
export const prompts={
 write:(b,{form='',titles=[],samples=[]}={})=>[
  b.kind==='news'?'ЗАВДАННЯ: новина за кількома незалежними повідомленнями. Перше речення: хто, що і де зробив. Далі найцікавіша подробиця, як це з’ясували, чого ще не знають. Назвіть, хто повідомив. 230–420 слів, 2–3 розділи. Фути, милі й фунти подавайте в метрах, кілометрах і кілограмах із ФАКТІВ. Без астрології.':
   `ЗАВДАННЯ: колонка «${b.rubric.uk}», 230–420 слів, у кожному розділі 2 абзаци по 3–5 речень. ${b.angle}\nФОРМА: ${form}`,
  b.day?`Стаття про ${b.day.uk}.`:'',titles.length?'Недавні заголовки, не повторюйте їхню будову:\n- '+titles.join('\n- '):'',
  samples.length?'ЗРАЗКИ ТОНУ (про інше; слів, образів і будови не беріть):\n'+samples.map(show).join('\n\n---\n'):'','ФАКТИ:\n'+b.facts,
  'Спершу подумки оберіть одну думку, заради якої людина дочитає. Потім напишіть статтю українською. Перечитайте вголос і виправте все, чого жива людина не сказала б.'].filter(Boolean).join('\n\n'),
 patch:(b,a,notes)=>['ЗАВДАННЯ: ви редактор. На кожне зауваження дайте одну заміну. quote: дослівний уривок зі СТАТТІ, найкраще ціле речення. text: нове речення, готове стати на це саме місце; порожній рядок, якщо речення краще викинути. Якщо замало слів, поверніть останнє речення абзацу разом із новим, що додає факт. Якщо речення однакової довжини, об’єднайте два сусідні в одне або розділіть довге. Не замінюйте одне порожнє слово іншим. Фактів не вигадуйте.',
  'ЗАУВАЖЕННЯ:\n- '+notes.join('\n- '),'СТАТТЯ:\n'+show(a),'ФАКТИ:\n'+b.facts].join('\n\n'),
 judge:(b,a)=>['ЗАВДАННЯ: ви головний редактор, статтю писав не ви. Звірте її з ФАКТАМИ й оцініть.',
  'claims: твердження, яких немає у ФАКТАХ і які з них не випливають. quote: дослівне речення. kind: «fact», якщо це вигадане ім’я, число, дата, подія, властивість карти, зорі, пози чи планети або вплив на здоров’я; «advice», якщо це звичайна порада; «example», якщо це загальний приклад із життя. text: правильна заміна за ФАКТАМИ або порожній рядок, щоб викинути. Переказ фактів іншими словами, висновок із них, опис того, що є в рядку «На малюнку», і загальновідоме зі шкільного підручника сюди не входять. Якщо все гаразд, порожній список.',
  'weak: до чотирьох найслабших речень (порожні, незграбні українською, нелогічні). quote: дослівно. text: ваш готовий варіант цього речення, живий і точний, або порожній рядок.',
  'Оцінки від 1 до 10, де 7 означає «друкую», а 5 «звичайний текст від машини»: concrete (конкретність), useful (чи дізнався читач щось корисне), natural (чи так говорить освічений українець), fresh (чи є деталь, яку захочеться переказати).',
  'СТАТТЯ:\n'+show(a),'ФАКТИ:\n'+b.facts].join('\n\n'),
 english:(b,a)=>['TASK: write the English version of this Ukrainian article for a British or American reader. Same facts, same order of ideas, same length. Retell it the way a good English columnist would; do not translate word for word. Contractions are fine. Plain verbs: is, has, does. No «not just X but Y», no triads for rhythm, no moral at the end, no words like energy, harmony, journey, embrace, gentle. Names of cards, stars and poses as in the FACTS. Add nothing.',
  'VOICE SAMPLE (other subject, do not reuse):\n'+show(SAMPLE_EN),'ARTICLE:\n'+show(a),'FACTS:\n'+b.facts].join('\n\n'),
 ideas:(topic,packs,{date='',liked=[],known=[]}={})=>['ЗАВДАННЯ: ви редактор сайту Galaxiora й шукаєте тему для статті. Читач випадковий: гортає стрічку, про астрологію, Таро, йогу й Індію не знає нічого. Для кожного набору ФАКТІВ запропонуйте до трьох запитань, які така людина справді ставить собі або друзям, і на які ці ФАКТИ відповідають.',
  'title: готовий заголовок українською, 30–90 знаків. Починайте зі знайомого: стосунки, робота, сон, втома, подарунок, сварка, забобон, що видно в небі. Додайте те, що дивує. Без термінів, загадок і метафор, без страху й обіцянок. pack: номер набору. angle: одним реченням, що саме читач дізнається.',
  'Якщо з набору не виходить запитання, яке цікавить сторонню людину, пропустіть набір.',`Рубрика: ${topic}. Дата: ${date}. Пора року й найближчі свята можна використати, якщо вони справді до речі.`,
  'ТАКЕ ПОДОБАЄТЬСЯ:\n- '+[...TASTE.good,...liked].slice(0,14).join('\n- '),'ТАКЕ НЕ ГОДИТЬСЯ:\n- '+TASTE.bad.join('\n- '),known.length?'УЖЕ Є НА САЙТІ, не повторюйте:\n- '+known.join('\n- '):'',...packs.map((p,i)=>`ФАКТИ, набір ${i+1}:\n${p}`)].filter(Boolean).join('\n\n'),
 titles:(b,a,known=[])=>['ЗАВДАННЯ: стаття готова, їй потрібен заголовок, який захоче відкрити людина не в темі. Запропонуйте шість різних пар: uk і en про те саме, 30–90 знаків.','Починайте зі знайомого кожному, додайте те, що дивує, назвіть предмет звичайним словом. Обіцяйте лише те, що є у СТАТТІ. Без термінів, загадок, метафор і страху. Щонайбільше три з шести можуть бути запитаннями.'+(b.name?' Назвіть саму подію: у заголовку має бути планета, повня, молодик чи свято зі СТАТТІ.':''),
  'ТАКЕ ПОДОБАЄТЬСЯ:\n- '+TASTE.good.join('\n- '),'ТАКЕ НЕ ГОДИТЬСЯ:\n- '+TASTE.bad.join('\n- '),known.length?'НЕДАВНІ ЗАГОЛОВКИ, не повторюйте їхню будову:\n- '+known.join('\n- '):'','СТАТТЯ:\n'+show(a.uk)].filter(Boolean).join('\n\n'),
 open:titles=>['ЗАВДАННЯ: ви гортаєте стрічку в телефоні. Астрологія, Таро, йога, Індія й телескопи вас не цікавлять, слів звідти ви не знаєте. Оцініть кожен заголовок від 1 до 10. clear: чи одразу зрозуміло, про що стаття. open: чи відкрили б ви її, чесно. Більшість заголовків у житті заслуговує на 3–6; 7 означає «відкрию зараз».',
  'Шкала. По 8–9: «'+TASTE.good.slice(0,3).join('», «')+'». По 2–3: «'+TASTE.bad.slice(0,4).join('», «')+'».','ЗАГОЛОВКИ:\n'+titles.map((t,i)=>`${i+1}. ${t}`).join('\n')].join('\n\n'),
 honest:(a,titles)=>['ЗАВДАННЯ: ви перевіряєте заголовки до готової СТАТТІ. honest від 1 до 10: чи каже стаття саме те, що обіцяє заголовок. 9–10: так, цими чи іншими словами. 5: щось перебільшено («повністю», «завжди», «ніколи»), припущення подано як факт або обіцяно більше, ніж є. 1–2: такого в статті немає або вона каже інше.','ЗАГОЛОВКИ:\n'+titles.map((t,i)=>`${i+1}. ${t}`).join('\n'),'СТАТТЯ:\n'+show(a)].join('\n\n'),
 patchEn:(b,a,notes)=>['TASK: you are the desk editor. Give one replacement for every remark. quote: exact words from the ARTICLE, best a whole sentence. text: the new sentence ready to stand in its place, or an empty string to drop it. Add no facts.','REMARKS:\n- '+notes.join('\n- '),'ARTICLE:\n'+show(a),'FACTS:\n'+b.facts].join('\n\n')};
export class QuotaError extends Error{}
const THINK={write:'high',patch:'medium',judge:'high',english:'medium',patchEn:'low',ideas:'high',titles:'high',open:'medium',honest:'medium'},SCHEMA={honest:HONEST,ideas:IDEAS,titles:TITLES,open:OPEN,judge:VERDICT,patch:CHANGES,patchEn:CHANGES};
export async function ask(role,args,{key,model,fetcher=fetch}){
 const r=await fetcher('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},signal:AbortSignal.timeout(180000),
  body:JSON.stringify({systemInstruction:{parts:[{text:RULES}]},contents:[{role:'user',parts:[{text:prompts[role](...args)}]}],generationConfig:{maxOutputTokens:16384,thinkingConfig:{thinkingLevel:THINK[role]},responseMimeType:'application/json',responseJsonSchema:SCHEMA[role]||PIECE}})});
 if(r.status===429)throw new QuotaError('Gemini limit reached');
 if(!r.ok)throw Error('Gemini HTTP '+r.status);
 const data=await r.json(),text=data?.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('')||'';
 let value=null;try{value=JSON.parse(text);}catch{/* the gate reports the wrong structure */}
 return {value,tokens:Number(data?.usageMetadata?.totalTokenCount)||0};
}
/** Only complaints that quote the text really count; an invented quote is the critic's mistake.
 * Ordinary advice and everyday examples are the author's right, invented facts are not. */
/** A sentence made mostly of the facts' own words, without a new number, is no invention whatever the critic says. */
const stems=t=>[...new Set((String(t).toLowerCase().match(/\p{L}{4,}/gu)||[]).map(w=>w.slice(0,5)))];
export function grounded(quote,facts){
 const have=new Set(stems(facts)),mine=stems(quote),known=new Set(facts.match(/\d+/g)||[]);
 return mine.length>3&&(String(quote).match(/\d+/g)||[]).every(n=>known.has(n))&&mine.filter(s=>have.has(s)).length/mine.length>=.5;
}
export function verdict(v,a,facts=''){
 const plain=s=>String(s).replace(/\s+/g,' ').replace(/[’ʼ`]/g,"'"),text=plain(textOf(a)),real=x=>typeof x?.quote==='string'&&x.quote.trim().length>7&&text.includes(plain(x.quote).trim().replace(/^[«"“]|[»"”.]$/g,''));
 if(!v||!Array.isArray(v.claims)||!Array.isArray(v.weak))return null;
 return {marks:['concrete','useful','natural','fresh'].map(k=>Number(v[k])||0),lies:v.claims.filter(x=>x?.kind==='fact'&&real(x)&&!grounded(x.quote,facts)),weak:v.weak.filter(real).slice(0,4)};
}
