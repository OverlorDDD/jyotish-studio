/** The editor's ear in plain code: empty words, repeated patterns, misspellings.
 * These remarks go back to the writer; `check` in gate.mjs decides on facts and safety. */
import {spawnSync} from 'node:child_process';
import {textOf} from './gate.mjs';
export const SAMPLE={
 uk:'Меркурій видно рідко: він не відходить далеко від Сонця. Його ловлять у сутінках, низько над дахами, лічені хвилини. Так буває і з важливою розмовою. Вона триває недовго, і добре, коли ви поруч, щойно вона почалася.',
 en:'Mercury is seldom seen, because it never strays far from the Sun. You catch it at dusk, low over the roofs, for a few minutes. An important talk can be like that. It is short, and it helps to be there when it starts.'};
const HABITS={
 uk:[[/(?<!\p{L})(чашк|чаю|чай|кав[аиуо]|кухн|шухляд|блокнот|підвіконн)\p{L}*/giu,1],[/(?<!\p{L})ви (дивитеся|дивитесь|берете|сидите|ставите|тримаєте|пишете)/giu,1],[/енергі\p{L}*/giu,2],[/внутрішн\p{L}*/giu,2],[/прост[оі]р\p{L}*/giu,2],[/гармоні\p{L}*/giu,1],[/рівноваг\p{L}*/giu,2],[/варто\s+\p{L}+|пам[’'ʼ]ятайте|зверніть увагу|важливо\s+\p{L}+/giu,2],[/сприятлив\p{L}*/giu,2],[/особлив\p{L}*/giu,2],
  [/не (обіцяє|гарантує|дає жодних)|жодних (гарантій|обіцянок)/giu,0],[/у сучасному світі|кожен з нас|дає їжу для роздумів|дозвольте собі|прислухайтеся до себе/giu,0]],
 en:[[/\b(cups?|tea|coffee|kitchens?|drawers?|notebooks?|windowsill)\b/gi,1],[/energ(y|ies|etic)/gi,2],[/inner/gi,2],[/spaces?\b/gi,2],[/harmon\w*/gi,1],[/gentl[ey]\w*/gi,2],[/remember|remind\w*|it is (important|worth|vital)/gi,2],[/embrac\w*|journey|landscape|tapestry|delve\w*/gi,0],[/not (promise|guarantee)|no guarantees/gi,0]]};
const RELATIVE={uk:/(?<!\p{L})(сьогодні\p{L}*|завтра\p{L}*|цього вечора)(?!\p{L})/iu,en:/\b(today|tomorrow|tonight|this evening)\b/i};
export function remarks(draft,brief){
 const out=[];
 for(const k of ['uk','en']){
  const text=textOf(draft[k]);
  for(const [re,max] of HABITS[k]){const hits=text.match(re)||[];if(hits.length>max)out.push(`${k}: empty wording, ${max?'at most '+max+' of':'never use'} «${[...new Set(hits.map(h=>h.toLowerCase()))].slice(0,3).join(', ')}»; say the concrete thing instead`);}
  if(brief.day&&RELATIVE[k].test(text))out.push(`${k}: the article stays in the archive, so write «${brief.day[k]}» instead of today, tomorrow or tonight`);
  if(brief.day&&text.split(brief.day[k]).length>4)out.push(k+': the date is repeated too often, name it once or twice');
  if(brief.rubric&&draft[k].title.toLowerCase().includes(brief.rubric[k].toLowerCase()))out.push(k+': the column name is shown separately, so the title must say what this article is about');
 }
 return out;
}
const plain=w=>w.toLowerCase().replace(/[’ʼ]/g,"'");
const OWN=/^(накшатр|тітх|панчанг|джйотіш|джйотиш|таро|аркан|асан|пранаям|ретроград|дост|пентакл|жезл|саттв|пурнім|амавас|екадаш|рікт|мугурт|мантр|джап|тратак|метт|шавасан|вервиц|галаксіор|ґ)/;
/** Unknown Ukrainian words, or null where the dictionary is not installed. */
export function misspelled(draft,facts,runner=spawnSync){
 const r=runner('hunspell',['-d','uk_UA','-i','utf-8','-l'],{input:textOf(draft.uk).replace(/[’ʼ]/g,"'"),encoding:'utf8',timeout:20000});
 if(r.error||r.status!==0)return null;
 const known=new Set((facts.toLowerCase().match(/[\p{L}’ʼ']+/gu)||[]).map(w=>plain(w).slice(0,5)));
 return [...new Set(r.stdout.split('\n').map(w=>w.trim()).filter(w=>w.length>3&&/^[а-яіїєґ'-]+$/.test(w)&&!OWN.test(w)&&!known.has(plain(w).slice(0,5))))];
}
/** A slip between и, і and ї («крокі»), е and є or г and ґ is corrected from the dictionary; anything bigger stays a remark. */
export function repair(draft,words,runner=spawnSync){
 const kin=['иії','еє','гґ'],near=(a,b)=>{const odd=[...a].map((c,i)=>[c,b[i]]).filter(([x,y])=>x!==y);return a.length===b.length&&odd.length===1&&kin.some(k=>k.includes(odd[0][0])&&k.includes(odd[0][1]));};
 const fix=new Map();
 for(const w of words){
  const r=runner('hunspell',['-d','uk_UA','-i','utf-8','-a'],{input:w+'\n',encoding:'utf8',timeout:20000}),line=(r.stdout||'').split('\n').find(x=>x.startsWith('& '));
  const good=line?.split(': ')[1]?.split(', ').filter(s=>w.length>4&&near(w,s.trim()));if(good?.length===1)fix.set(w,good[0].trim());
 }
 if(!fix.size)return {draft,left:words};
 const text=t=>t.replace(/[\p{L}’'ʼ-]+/gu,w=>fix.get(w)??w),uk=draft.uk;
 return {draft:{...draft,uk:{title:text(uk.title),lead:text(uk.lead),sections:uk.sections.map(s=>({heading:text(s.heading),paragraphs:s.paragraphs.map(text)}))}},left:words.filter(w=>!fix.has(w))};
}
