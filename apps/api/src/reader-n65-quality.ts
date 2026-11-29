/** N6.5: bounded literal-claim verification and beginner-first editorial policy.
 * No ephemeris, new provider call, semantic-model inference or birth data transmission.
 * Only explicit simple placement statements are checked; this is not a general
 * natural-language fact checker. Ambiguous compound sentences remain reviewable.
 */
import type {CalculatedChart} from '../../../packages/jyotish-core/src/index.ts';
import {buildReader10Facts,dignityOf,PLANETS,type Planet,type Dignity} from './reader10-facts.ts';
import {verifiedVargaSource} from './reader-varga-n4.ts';
import {buildD60Preview} from './reader-d60-n47.ts';
import {PLANET_NAME,SIGN_IN,SIGN_NAME} from './reader10-texts.ts';
type Lang='uk'|'en';
type Placement={sign:number;house:number;dignity:Dignity};
export type N65LocalQuality={positions:Record<number,Partial<Record<Planet,Placement>>>;d60Note?:string};
export const N65_PROMPT='Return ONLY JSON {"chapters":[{"id":"requested id","lead":"Complete sentence.","paragraphs":[{"text":"Complete paragraph.","evidenceIds":["provided id"]}]}]}. Write a short, personal traditional Jyotish consultation for a complete beginner, in the requested language. Never recite chart data: the website displays the technical facts separately. Use everyday situations and plain words instead of lagna, dispositor, house numbers, dignity, yoga names, varga codes or dasha terminology. Each chapter answers three questions naturally, not as labels: what is distinctive about this person, why it matters in THIS area, and one specific small action or choice to try. Lead with a concrete tension, not universal praise. Use the required evidence IDs across paragraphs, discuss the actual factors in ordinary language, and put IDs only in evidenceIds. A .core ID represents all the supplied facts in that bundle. Never invent or recalculate placements, biography, promises or predictions. Keep D1 primary; use the most relevant supplied ordinary divisional contrast to qualify it, not list charts or count repeated signs as independent proof. For money distinguish how resources arrive, are retained and are spent; do not infer saving ability from Hora alone. For work distinguish working conditions and learning styles; for love use partnership evidence, not child-related factors as proof of marriage. For home connect security with concrete habits. For timing distinguish the longer and shorter cycles, explain their actual direct or indirect interaction in plain words, and give a bounded next step; do not invent missing periods. No named yogas, no medical or investment advice. A separate local note handles conditional D60; do not discuss D60 yourself. Do not state planet placements, signs, house numbers, rulerships or dignity in the reading itself; translate their significance into everyday situations. Technical facts are already displayed verbatim by the server. No digits, inline IDs, dates, degrees, percentages, markup, links or unsupported planets in prose. Avoid stock lines such as unique period, unlock potential, strong foundation, steady progress or turn challenges into wisdom. Use a lead of about 8–14 words, two ordinary paragraphs of about 18–26 words each, and three timing paragraphs of about 18–24 words each. Honor the supplied minimum word counts. Rich timing must distinguish both cycles and their interaction; aim for 65–85 words, with at least the supplied minimum. Aim for 400–520 words for the full report, not 400–520 words per chapter. For a subset write only its requested chapters. Finish every sentence and the full JSON.';

const aliases:Record<Planet,string>={
 Sun:'Sun|Сонце|Сонця',Moon:'Moon|Місяць|Місяця',Mars:'Mars|Марс|Марса',
 Mercury:'Mercury|Меркурій|Меркурія',Jupiter:'Jupiter|Юпітер|Юпітера',
 Venus:'Venus|Венера|Венери',Saturn:'Saturn|Сатурн|Сатурна',Rahu:'Rahu|Раху',Ketu:'Ketu|Кету'
};
const ordUk=['першому','другому','третьому','четвертому',"п'ятому",'шостому','сьомому','восьмому',"дев'ятому",'десятому','одинадцятому','дванадцятому'];
const ordEn=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
const normal=(s:string)=>s.toLowerCase().replace(/[’ʼ‘]/gu,"'");
const ordinal=(s:string)=>{const t=normal(s);const n=/^\d{1,2}/.exec(t);return n?Number(n[0]):Math.max(ordUk.indexOf(t),ordEn.indexOf(t))+1;};
const houseUk='('+ordUk.join('|')+'|[1-9](?:-му|-м)?|1[0-2](?:-му|-м)?)\\s+домі';
const houseEn='('+ordEn.join('|')+'|(?:[1-9]|1[0-2])(?:st|nd|rd|th)?)\\s+house';
const signThemes:Record<Lang,string[]>={
 uk:['швидко брати ініціативу','зберігати звичний ритм','обговорювати різні варіанти','шукати відчуття безпеки','виражати себе творчо','перевіряти деталі','домовлятися з іншими','працювати з непростими змінами','шукати сенс і нові можливості','планувати послідовні кроки','мислити самостійно','спиратися на уяву й співчуття'],
 en:['take initiative quickly','keep a familiar rhythm','talk through different options','seek a sense of security','express yourself creatively','check the details','find agreement with others','work through difficult changes','seek meaning and new options','plan sequential steps','think independently','draw on imagination and empathy']
};
const actions:Record<Lang,string[]>={
 uk:['Зробіть один невеликий пробний крок, перш ніж братися за всю справу.','Відведіть час на повторення однієї звичної дії без поспіху.','Перед рішенням запишіть два варіанти й обговоріть їх.','Назвіть одну умову, яка дала б вам більше відчуття безпеки.','Спробуйте виразити свою ідею на конкретному прикладі.','Перевірте одну важливу деталь, перш ніж робити висновок.','Сформулюйте одну домовленість, прийнятну для обох сторін.','Розділіть складну зміну на один посильний крок.','Запишіть, заради чого варто продовжувати саме цю справу.','Виберіть наступний крок і визначте строк його виконання.','Порівняйте власне рішення з поширеною думкою.','Спробуйте спершу описати ситуацію словами іншої людини.'],
 en:['Take one small trial step before committing to the whole task.','Set aside time to repeat one familiar action without rushing.','Write down two options and discuss them before deciding.','Name one condition that would help you feel more secure.','Try expressing your idea through a concrete example.','Check one important detail before drawing a conclusion.','State one agreement that works for both people.','Break a difficult change into one manageable step.','Write down why this particular task is worth continuing.','Choose the next step and give it a deadline.','Compare your own decision with the prevailing opinion.','Try describing the situation from the other person’s point of view.']
};
const roles:Record<Planet,Record<Lang,string>>={
 Sun:{uk:'у питаннях відповідальності',en:'when taking responsibility'},Moon:{uk:'в емоційних реакціях',en:'in emotional reactions'},
 Mars:{uk:'у способі діяти',en:'when taking action'},Mercury:{uk:'у навчанні та спілкуванні',en:'when learning and communicating'},
 Jupiter:{uk:'у пошуку сенсу',en:'when seeking meaning'},Venus:{uk:'у близьких стосунках',en:'in close relationships'},
 Saturn:{uk:'у довгострокових зобов’язаннях',en:'in long-term commitments'},Rahu:{uk:'',en:''},Ketu:{uk:'',en:''}
};
/** Only the same verified sign-level D60 facts already eligible for N6.4.
 * No D60 house or ascendant, no independently certified birth time. */
export function n65D60Note(chart:CalculatedChart,lang:Lang):string|undefined{
 const preview=buildD60Preview(chart,lang);
 if(preview.status!=='conditional_signs')return;
 const factor=preview.factors[0];if(!factor)return;
 const role=roles[factor.planet as Planet]?.[lang];if(!role)return;
 const a=signThemes[lang][factor.d1Sign-1],b=signThemes[lang][factor.d60Sign-1];
 if(!a||!b)return;
 return lang==='uk'?
  'Локальне умовне уточнення (D60): '+(a===b?
   'обидва розраховані знаки вказують на можливу схильність '+a+' '+role+'. ':
   'за точного часу '+role+' можуть поєднуватися прагнення '+a+' та потреба '+b+'. ')+actions.uk[factor.d60Sign-1]:
  'Local conditional note (D60): '+(a===b?
   'both calculated signs suggest a possible tendency to '+a+' '+role+'. ':
   'if the birth time is accurate, wanting to '+a+' may coexist with needing to '+b+' '+role+'. ')+actions.en[factor.d60Sign-1];
}
export function buildN65LocalQuality(chart:CalculatedChart,lang:Lang,allowD60:boolean):N65LocalQuality|undefined{
 const verified=verifiedVargaSource(chart);if(!verified)return;
 const f=buildReader10Facts(chart);
 const positions:N65LocalQuality['positions']={1:Object.fromEntries(PLANETS.map(n=>[n,{sign:f.planets[n].sign,house:f.planets[n].house,dignity:f.planets[n].dignity}]))};
 // D2 is not an ordinary sign/house dignity reading, D60 never has houses here.
 for(const c of verified.charts.filter(v=>v.division!==1&&v.division!==2&&v.division!==60)){
  positions[c.division]=Object.fromEntries(c.planets.map(p=>[p.name,{sign:p.sign,house:p.house,dignity:dignityOf(p.name as Planet,p.sign)}]));
 }
 return {positions,...(allowD60?{d60Note:n65D60Note(chart,lang)}:{})};
}
function scope(sentence:string):number|null{
 const codes=[...sentence.matchAll(/(?<![\p{L}\p{N}])(?:d|д)[ -]?(\d{1,2})(?![\p{L}\p{N}])/giu)].map(m=>Number(m[1]));
 const themes:[number,RegExp][]=[
  [1,/\b(?:natal|main|birth) chart\b|(?:основн|натальн)\p{L}*\s+карт\p{L}*/iu],
  [9,/\b(?:navamsha|navamsa|partnership chart|marriage chart)\b|навамш\p{L}*|карт\p{L}*\s+(?:партнерства|шлюбу)/iu],
  [10,/\b(?:dashamsha|dasamsa|career chart|professional chart)\b|дашамш\p{L}*|професійн\p{L}*\s+карт\p{L}*|карт\p{L}*\s+кар'єри/iu],
  [7,/\b(?:saptamsha|saptamsa|children's chart)\b|саптамш\p{L}*|карт\p{L}*\s+дітей/iu],
  [24,/\b(?:education chart|learning chart)\b|карт\p{L}*\s+(?:освіти|навчання)/iu],
  [60,/\b(?:shashtiamsha|shashtiamsa)\b|шаштіамш\p{L}*|шаштьямш\p{L}*/iu]
 ];
 for(const [d,re] of themes)if(re.test(sentence))codes.push(d);
 const unique=[...new Set(codes)];return unique.length>1?null:unique[0]??1;
}
/** Recognise only simple affirmative placement clauses. Never guess the
 * meaning of a paraphrase or treat an aspect/lordship as a placement. */
export function n65LiteralIssue(text:string,local:N65LocalQuality):string|null{
 for(const raw of normal(text).split(/[.!?;]+/u)){
  const s=raw.trim();if(!s)continue;
  // Negation, comparison and hypotheticals need a real language parser.
  if(/(?:^|[^\p{L}])(?:not|never|if|не|ніби|якщо|припустімо)(?!\p{L})/iu.test(s))continue;
  const d=scope(s);if(d===null)continue;
  if(d===60&&/(?:\bhouse\b|\bascendant\b|домі|асцендент|лагн)/iu.test(s))return 'semantic_d60_house';
  for(const n of PLANETS){
   const planet='(?<![\\p{L}\\p{N}])(?:'+aliases[n]+')(?![\\p{L}\\p{N}])';
   const uk=planet+'\\s+(?:(?:перебуває|знаходиться|розташований|розташована|стоїть|в\\s+екзальтації|у\\s+падінні)\\s+)?(?:у|в)\\s+';
   const en=planet+'\\s+(?:(?:is|sits|lies|stands|occupies|is exalted|is debilitated)\\s+)?(?:in\\s+(?:the\\s+)?|the\\s+)';
   const house=new RegExp('(?:'+uk+houseUk+'|'+en+houseEn+')','iu').exec(s);
   const dignityHouse=new RegExp('(?:екзальтація|падіння)\\s+'+planet+'\\s+(?:у|в)\\s+'+houseUk+'|(?:exaltation|debilitation)\\s+of\\s+'+planet+'\\s+in\\s+(?:the\\s+)?'+houseEn,'iu').exec(s);
   const match=house||dignityHouse;
   if(match){
    const h=ordinal(match[1]||match[2]);
    const p=local.positions[d]?.[n];
    if(d===60)return 'semantic_d60_house';
    if(d===2)return 'semantic_hora_house';
    if(p&&h>=1&&h<=12&&p.house!==h)return 'semantic_house_mismatch';
   }
   const p=local.positions[d]?.[n];if(!p)continue;
   const exalted=new RegExp(planet+'\\s+(?:is\\s+exalted|(?:в|у)\\s+екзальтації)|(?:екзальтація\\s+'+planet+'\\s+(?:у|в)|exaltation\\s+of\\s+'+planet+'\\s+in)','iu');
   const fallen=new RegExp(planet+'\\s+(?:is\\s+debilitated|(?:в|у)\\s+падінні)|(?:падіння\\s+'+planet+'\\s+(?:у|в)|debilitation\\s+of\\s+'+planet+'\\s+in)','iu');
   if(exalted.test(s)&&p.dignity!=='exalted'||fallen.test(s)&&p.dignity!=='debilitated')return 'semantic_dignity_mismatch';
   for(let i=0;i<12;i++){
    const ukSign=SIGN_IN[i].uk.replace(/^(?:у|в) /u,'');
    const enSign=SIGN_NAME[i].en;
    const claim=new RegExp('(?:'+uk+'(?:знаку\\s+)?'+ukSign+'|'+en+enSign+')(?!\\p{L})','iu');
    if(claim.test(s)&&p.sign!==i+1)return 'semantic_sign_mismatch';
   }
  }
  if(/(?:створює|утворює|формує)\s+(?:раджа[- ]йог|раджа[- ]йоґ)|(?:creates|forms|produces)\s+(?:a\s+)?raja[- ]yoga/iu.test(s))return 'semantic_uncertified_yoga';
 }
 return null;
}
/** Style remains advisory: no extra calls or rejection for jargon or length. */
export function n65StyleFlags(text:string):string[]{
 const out:string[]=[];
 if(/диспозитор|антардаш|махадаш|йога[- ]карака|лагн[аиіу]|знаков\p{L}*\s+гідн|екзальтац|dispositor|antardasha|mahadasha|yogakaraka|lagna|exaltation|debilitation/iu.test(text))out.push('jargon');
 if(/унікальн\p{L}*\s+час|поступов\p{L}*,?\s+але\s+впевнен|потенціал\s+для\s+внутрішнього\s+зростання|будь-які\s+виклики|unique (?:time|period)|unlock your potential|steady progress|solid foundation/iu.test(text))out.push('stock');
 return out;
}
