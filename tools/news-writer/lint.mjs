/** The desk editor in plain code. Every remark quotes the place and says what to do, so the
 * model can repair it; the sum of weights decides whether a text is fit to print.
 * One hit proves nothing: people use these words too. A pile of them makes the machine voice. */
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {textOf} from './gate.mjs';
const w=(re,max,cost,why)=>({re,max,cost,why});
const b='(?<!\\p{L})',e='(?!\\p{L})',u=(s,f='giu')=>new RegExp(b+'(?:'+s+')'+e,f);
export const PATTERNS={uk:[
 w(u('не (?:просто|лише|тільки)[^.!?\\n]{2,70}?(?:,? а(?: й| і| ще)?|,? але й)'),0,2,'конструкція «не просто X, а Y»: скажіть одразу Y'),
 w(u('це не (?:про )?[^.!?\\n,]{2,50}(?:, а|\\. Це)'),0,2,'протиставлення з вигаданим опонентом: приберіть заперечення'),
 w(u('варто (?:пам[’\'ʼ]ятати|зазначити|розуміти|зауважити|зважати)|пам[’\'ʼ]ятайте,? що|важливо (?:розуміти|пам[’\'ʼ]ятати|усвідомлювати)|зверніть увагу|не забувайте'),0,2,'повчання: дайте саму пораду'),
 w(u('дозвольте собі|прислухайтеся до себе|будьте в моменті|тут і зараз|знайдіть час для себе|відповідь прийде сама|чистим розумом|ґрунт під ногами'),0,2,'фраза з порадника: приберіть або замініть дією'),
 w(u('у (?:цій|даній) статті|цей текст|розгляньмо|поговоримо про|для читача|читач(?:ам|ів|еві)?,? як\\p{L}+ цікав\\p{L}*|як відомо|не секрет'),0,2,'розмова про сам текст: приберіть'),
 w(u('(?:відкрива|розширю|поглиблю)\\p{L}+ (?:нов|наш|ваш)\\p{L}+[^.!?\\n]{0,40}|ключ до [^.!?\\n]{3,30}|нов(?:і|их) (?:шар|гран|горизонт|можливост)\\p{L}*|масштаб\\p{L}* космічн\\p{L}*|складність Всесвіту'),0,2,'роздування значення: лишіть факт'),
 w(u('нагаду(?:є|ють) (?:нам |вам )?про|символізу\\p{L}+|уособлю\\p{L}+|втілю(?:є|ють)|відігра\\p{L}+ [^.!?\\n]{0,20}роль|є свідченням|слугу\\p{L}+|викону\\p{L}+ роль'),1,1.5,'тлумачення замість факту: скажіть простим дієсловом'),
 w(u('енергі\\p{L}*|вібраці\\p{L}*|гармоні\\p{L}*|рівноваг\\p{L}*|баланс\\p{L}*|трансформ\\p{L}*|усвідомлен\\p{L}*|потенціал\\p{L}*|ресурс\\p{L}*|аур[аиуі]'),1,1.5,'порожнє слово: назвіть, що саме відбувається'),
 w(u('внутрішн\\p{L}*|глибин\\p{L}*|глибок\\p{L}*|глибше|прост[оі]р\\p{L}*|сенс\\p{L}*|присутн(?:ість|ості)|єдн(?:ість|ості)'),1,1.5,'туманне слово: замініть конкретним'),
 w(u('унікальн\\p{L}*|особлив\\p{L}*|справжн\\p{L}*|неймовірн\\p{L}*|дивовижн\\p{L}*|магічн\\p{L}*|чарівн\\p{L}*|надзвичайн\\p{L}*|потужн\\p{L}*'),1,1.5,'оцінка замість деталі: покажіть, чим саме'),
 w(u('спок(?:ій|ою|оєм|ійно|ійн\\p{L}*)|тиш(?:а|і|у|ею)|без поспіху|не поспішаючи|м[’\'ʼ]як\\p{L}*|затиш\\p{L}*'),3,1,'заспокійливий фон повторюється: лишіть один раз'),
 w(u('чашк\\p{L}*|горнят\\p{L}*|чаю|чай|чаєм|кав[аиуі]|кавою|кухн\\p{L}*|кухонн\\p{L}*|підвіконн\\p{L}*|плед\\p{L}*|шухляд\\p{L}*|блокнот\\p{L}*|вікн(?:о|а|ом|і)|свічк\\p{L}*|вечірн\\p{L}+ світл\\p{L}*'),0,1.5,'декорація, якої немає у фактах: викиньте'),
 w(u('водночас|тим часом|натомість|таким чином|крім того|більш того|отже|відтак|зрештою|загалом|адже'),2,1,'зайва зв’язка'),
 w(u('допомага\\p{L}+(?: вам| нам)? \\p{L}+ти(?:ся|сь)?|дозволя\\p{L}+(?: вам| нам)? \\p{L}+ти(?:ся|сь)?'),1,1.5,'«допомагає/дозволяє зробити»: хай предмет сам діє'),
 w(u('здійсн\\p{L}+|забезпечу\\p{L}+|явля\\p{L}*ться|на протязі|в якості|приймати участь|слідуюч\\p{L}*|співпада\\p{L}+|вірно|даний|дана|дане|за рахунок|в першу чергу|по відношенню|на сьогоднішній день|самий (?:кращий|головний)|задавати питання|рахую,? що|виключно|в залежності|прийма\\p{L}+ рішення|повсякденн\\p{L}*'),0,1.5,'канцеляризм або калька'),
 w(u('(?:під час|для|після|шляхом|з метою|внаслідок) (?:\\p{L}+ )?\\p{L}{4,}(?:ання|ення|іння)'),2,1,'ланцюг віддієслівних іменників: скажіть дієсловом'),
 w(u('дві тисячі \\p{L}+|(?:сто|двісті|триста|чотириста|п[’\'ʼ]ятсот) \\p{L}+ (?:світлов|кілометр|рок)\\p{L}*|тисяч[аі] дев[’\'ʼ]ятсот \\p{L}+'),0,2,'числа й роки пишіть цифрами'),
 w(u('ви (?:дивитеся|дивитесь|берете|сидите|ставите|тримаєте|відчуваєте|помічаєте|розумієте|готові)|ви можете (?:помітити|відчути)'),1,1.5,'не описуйте, що читач робить чи відчуває'),
 w(u('(?:іноді|часом|буває|трапляється)'),2,1,'розмите «іноді»: наведіть випадок'),
 w(u('абсолютно|повністю|цілком|відверто|щиро|рясно|обов[’\'ʼ]язково|завжди|прямо|чітк\\p{L}+|чітко|точн(?:ий|а|е|і|у|о)|дієв\\p{L}+|ефективн\\p{L}+|свідомо|регулярн\\p{L}+|надзвичайно|дуже'),2,1,'підсилювач нічого не додає: викиньте слово'),
 w(/—|–(?!\d)/gu,2,1,'забагато тире: розділіть на речення'),
 w(/!/gu,0,2,'знак оклику'),
 w(u('(?:виконувати|робити|практикувати) заборонено|слід \\p{L}+ти|необхідно|у таких випадках|існу(?:є|ють)|є сигналом|під час виконання|дан(?:ий|а|е|і) (?:практика|вправа|поза|положення)|без додаткових зусиль|самостійно'),1,1,'мова інструкції: скажіть, як тренер людині поруч'),
 w(u('\\d*-?(?:фут|дюйм|мил[ьія]|фунт)\\p{L}*'),0,1.5,'переведіть у метри, кілометри чи кілограми'),
 w(u('найдивніш\\p{L}*|найцікавіш\\p{L}*'),0,1.5,'не оголошуйте, що буде цікаво: покажіть саму деталь'),
 w(u('ШІ|нейромереж\\p{L}*|мовн\\p{L}+ модел\\p{L}*'),0,3,'автор говорить про себе')],
en:[
 w(/\bnot (?:just|only|merely|simply)\b[^.!?\n]{2,80}?\bbut\b|\bit(?:’|')?s not [^.!?\n]{2,60}[.,;] it(?:’|')?s\b/gi,0,2,'«not just X but Y»: say Y'),
 w(/\b(?:remember that|it is (?:important|worth|vital|crucial)|keep in mind|take a moment to|allow yourself|listen to yourself)\b/gi,0,2,'preaching: give the advice itself'),
 w(/\b(?:delve\w*|tapestry|testament|embrac\w+|journey|landscape|realm|nestled|vibrant|pivotal|crucial|intricate|robust|seamless\w*|underscor\w+|showcas\w+|foster\w*|elevat\w+|resonat\w+|unlock\w*|profound\w*|timeless|transformative)\b/gi,0,1.5,'stock word: use a plain one'),
 w(/\b(?:energ(?:y|ies|etic)|harmon\w+|balance[ds]?|inner|depths?|space|essence|potential|mindful\w*|presence)\b/gi,2,1.5,'vague word: name the thing'),
 w(/\b(?:serves as|stands as|a reminder (?:that|of)|symboli[sz]\w+|plays an? \w+ role|speaks to|invites (?:you|us) to|encourages (?:you|us) to)\b/gi,1,1.5,'use «is», «has» or the action'),
 w(/\b(?:cups?|mugs?|tea|coffee|kitchens?|windowsills?|notebooks?|blankets?|candles?|drawers?)\b/gi,0,1.5,'decoration absent from the facts'),
 w(/\b(?:additionally|moreover|furthermore|meanwhile|ultimately|overall|in conclusion|at the same time)\b/gi,1,1,'needless connector'),
 w(/\b(?:unique|special|truly|deeply|incredibl\w+|remarkabl\w+|breathtaking|magical|gentle|gently|quiet(?:ly)?)\b/gi,2,1,'praise instead of detail'),
 w(/, (?:highlighting|underscoring|reflecting|symbolizing|creating|allowing|offering|bringing|reminding)\b/gi,1,1.5,'shallow -ing ending: stop at the fact'),
 w(/—/g,2,1,'too many dashes'),w(/!/g,0,2,'exclamation mark'),w(/\bin this article\b|\blet(?:’|')s (?:explore|dive)\b/gi,0,2,'talk about the text itself')]};
const sentences=t=>t.split(/(?<=[.!?…])\s+/).map(s=>s.trim()).filter(Boolean),count=s=>(s.match(/[\p{L}\p{N}’'ʼ-]+/gu)||[]).length;
const TRIAD={uk:/(\p{L}{4,}), (\p{L}{4,}) (?:та|і|й) (\p{L}{4,})/gu,en:/(\w{4,}), (\w{4,}),? and (\w{4,})/g};
/** Rhythm and shape: the habits no word list can see. */
export function rhythm(a,k){
 const out=[],paragraphs=a.sections.flatMap(s=>s.paragraphs),all=paragraphs.flatMap(sentences),n=all.map(count);
 const add=(cost,note)=>out.push({cost,note:k+': '+note}),uk=k==='uk';
 if(n.length>=8){const m=n.reduce((x,y)=>x+y,0)/n.length,sd=Math.sqrt(n.reduce((x,y)=>x+(y-m)**2,0)/n.length);
  if(sd/m<.3)add(1,uk?'усі речення однакової довжини (близько '+Math.round(m)+' слів): десь поставте коротке, десь довше':'sentences are all about '+Math.round(m)+' words long: vary them');}
 const starts=all.map(s=>s.toLowerCase().match(/^[«"“]?(\p{L}+)/u)?.[1]).filter(Boolean),many=Object.entries(starts.reduce((o,s)=>(o[s]=(o[s]||0)+1,o),{})).filter(([s,c])=>c>Math.max(3,all.length*.18)&&s.length>1);
 if(many.length)add(1,(uk?'речення починаються однаково: ':'sentences begin alike: ')+many.map(x=>x[0]).join(', '));
 const sizes=a.sections.map(s=>s.paragraphs.length+':'+s.paragraphs.map(p=>sentences(p).length).join());
 if(a.sections.length>2&&new Set(sizes).size===1&&a.sections[0].paragraphs.length>1)add(1.5,uk?'усі розділи збудовано однаково: зробіть один коротшим':'every section has the same build: make one shorter');
 const triads=[...paragraphs.join('\n').matchAll(TRIAD[k])];if(triads.length>2)add(1.5,(uk?'трійки заради ритму: ':'triads for rhythm: ')+triads.slice(0,3).map(m=>'«'+m[0]+'»').join(', '));
 const last=sentences(paragraphs.at(-1)||'').at(-1)||'';
 if((uk?/^(?:Це|Саме|Так|Тож|Отже|Адже|Нехай|Хай)(?!\p{L})|(?:життя|світ[іу]?|душ[іу]|серц[еяі]|себе|шлях\p{L}*)\.$/iu:/^(?:This is|That is|And that|In the end|Ultimately)|\b(?:life|world|soul|heart|yourself|journey)\.$/i).test(last))add(1.5,(uk?'мораль наприкінці: закінчіть на дії або факті: ':'a moral at the end: stop at an action or a fact: ')+'«'+last.slice(0,90)+'»');
 for(const s of a.sections){const h=s.heading.toLowerCase().match(/\p{L}{5,}/gu)||[],first=(sentences(s.paragraphs[0])[0]||'').toLowerCase();if(h.length>1&&h.every(x=>first.includes(x.slice(0,5))))add(1,(uk?'перше речення повторює підзаголовок ':'the first sentence repeats the heading ')+'«'+s.heading+'»');}
 return out;
}
/** Words from the facts are always allowed: a candle belongs in a text about candle gazing. */
export function patterns(a,k,facts=''){
 const text=textOf(a),known=facts.toLowerCase(),out=[];
 for(const p of PATTERNS[k]){
  let hits=[...text.matchAll(p.re)].map(m=>m[0].trim());
  if(!/—/.test(p.re.source))hits=hits.filter(h=>h.includes(' ')||!known.includes(h.toLowerCase().slice(0,Math.max(4,h.length-2))));
  if(hits.length>p.max)out.push({cost:p.cost*Math.min(3,hits.length-p.max),note:k+': '+p.why+': '+[...new Set(hits)].slice(0,4).map(h=>'«'+h.slice(0,70)+'»').join(', ')+(p.max?` (можна не більше ${p.max})`:'')});
 }
 return out;
}
const KIND={unknown:'немає такого слова',nonstandard:'ненормативне слово, замініть',case:'неправильний відмінок',agreement:'слова не узгоджені',informal:'звертання на «ти», має бути «ви»'};
/** Spelling, case and agreement; null when Python or the dictionary is missing. */
export function morphology(text,facts,runner=spawnSync){
 const r=runner('python3',['-E','-P',fileURLToPath(new URL('./morph.py',import.meta.url))],{input:JSON.stringify({text,facts}),encoding:'utf8',timeout:60000});
 if(r.error||r.status!==0)return null;
 try{return JSON.parse(r.stdout);}catch{return null;}
}
export const grammar=(list,k='uk')=>(list||[]).map(x=>({cost:x.kind==='nonstandard'?1:3,note:`${k}: ${KIND[x.kind]}: «${x.quote}»`}));
/** Repeats across the archive: the surest sign of a machine is the tenth text built like the first. */
export function echoes(a,k,past){
 const out=[],opening=t=>(t.toLowerCase().match(/[\p{L}\p{N}’'ʼ]+/gu)||[]).slice(0,3).join(' '),first=x=>opening(x.sections[0].paragraphs[0]);
 if(past.some(p=>first(p)===first(a)))out.push({cost:2,note:k+': так само починається інша стаття: «'+first(a)+'»'});
 const grams=t=>{const s=t.toLowerCase().match(/[\p{L}\p{N}’'ʼ]+/gu)||[],g=new Set();for(let i=0;i+6<=s.length;i++)g.add(s.slice(i,i+6).join(' '));return g;};
 const mine=grams(textOf(a)),old=new Map();for(const p of past)for(const g of grams(textOf(p)))if(mine.has(g))old.set(g,(old.get(g)||0)+1);
 if(old.size>2)out.push({cost:2,note:k+': ці слова вже були в інших статтях: '+[...old.keys()].slice(0,3).map(x=>'«'+x+'»').join(', ')});
 const heads=new Set(past.flatMap(p=>p.sections.map(s=>s.heading.toLowerCase()))),same=a.sections.filter(s=>heads.has(s.heading.toLowerCase()));if(same.length>1)out.push({cost:1,note:k+': підзаголовки вже використано: '+same.map(s=>'«'+s.heading+'»').join(', ')});
 return out;
}
const RELATIVE={uk:/(?<!\p{L})(?:сьогодні\p{L}*|завтра\p{L}*|цього вечора)(?!\p{L})/iu,en:/\b(?:today|tomorrow|tonight|this evening)\b/i};
export function lint(a,k,{facts='',past=[],day=null,rubric=null,words=morphology}={}){
 const text=textOf(a),out=[...patterns(a,k,facts),...rhythm(a,k),...echoes(a,k,past)];
 if(k==='uk')out.push(...grammar(words(text,facts)));
 if(day&&RELATIVE[k].test(text)&&!RELATIVE[k].test(facts))out.push({cost:5,note:`${k}: стаття лишається в архіві: замість «сьогодні» чи «завтра» напишіть «${day[k]}»`});
 if(day&&text.split(day[k]).length>3)out.push({cost:1.5,note:k+': дату названо надто часто, досить одного разу'});
 if(rubric&&a.title.toLowerCase().includes(rubric[k].toLowerCase()))out.push({cost:1.5,note:k+': назва рубрики стоїть окремо, у заголовку скажіть, про що стаття'});
 return {notes:out.sort((x,y)=>y.cost-x.cost).map(x=>x.note),cost:Math.round(out.reduce((s,x)=>s+x.cost,0)*10)/10};
}
