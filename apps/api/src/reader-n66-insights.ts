/** N6.6: deterministic, topic-specific consultation briefs, not predictive scores.
 * The existing D60 certificate concerns the transformation of fixed longitudes.
 * An explicit exact-time input authorizes NOMINAL interpretation for that input,
 * not a claim of continuous birth-time stability or independently certified time.
 * No changes to ephemeris, public N4 wire contract or provider quotas.
 */
import type {CalculatedChart} from '../../../packages/jyotish-core/src/index.ts';
import {makeN4D60Candidate,type D60Candidate} from './n4-d60-candidate.ts';
import type {ChartVerification} from './jyotish-integrity.ts';
import {verifiedVargaSource} from './reader-varga-n4.ts';
import {PLANETS,signLord,dignityOf,aspectedHouses,buildReader10Facts,type Planet,type Dignity} from './reader10-facts.ts';
import {PLANET_NAME,SIGN_NAME} from './reader10-texts.ts';
import type {Reader10Chapter} from './reader10.ts';
type Lang='uk'|'en';
type Area=Reader10Chapter['id'];
type Pos={name:Planet;sign:number;house:number;dignity:Dignity};
export type N66D60={lagna:number;planets:Pos[];scope:'nominal_entered_time'};
export type N66Insight={id:string;text:string;display:string[];d60:boolean};
export const n66Enabled=()=>process.env.GALAXIORA_N66_ENABLED==='1'&&process.env.GALAXIORA_N65_LEGACY!=='1';
const validSign=(s:number)=>Number.isInteger(s)&&s>=1&&s<=12;
const house=(sign:number,lagna:number)=>(sign-lagna+12)%12+1;
const lord=(lagna:number,h:number)=>signLord((lagna+h-2)%12+1);
const strong=(d:Dignity)=>d==='own'||d==='exalted';
const contrast=(a:Dignity,b:Dignity)=>strong(a)&&b==='debilitated'||a==='debilitated'&&strong(b);
const signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const H=['personal choices','income and retained resources','initiative, skills and communication','home and family security','creative work and learning','service, routine and problem solving','partnership and agreements','shared resources and difficult changes','education, values and mentors','career and responsibility','networks and gains','privacy, recovery and expenditure'];
const THEMES:Record<Planet,string>={Sun:'responsibility and recognition',Moon:'emotional needs and security',Mars:'initiative and handling conflict',Mercury:'learning and communication',Jupiter:'judgment and guidance',Venus:'cooperation and aesthetic choices',Saturn:'structure and long-term obligations',Rahu:'unfamiliar ambitions',Ketu:'distance and selective involvement'};
const SPECS:Record<Area,{houses:number[];natural:Planet;divisions:number[];question:string}>={
 self:{houses:[1],natural:'Moon',divisions:[27,9],question:'Describe a recognizable behavior, what energizes or drains the person, and how to work with that tendency.'},
 money:{houses:[2,11,12],natural:'Jupiter',divisions:[16],question:'Distinguish earning channels, keeping money, and expenses. Connect a specific money habit to the actual linkage; no financial prediction.'},
 work:{houses:[10,3,6],natural:'Sun',divisions:[10,24],question:'Name suitable types of tasks, working conditions and a skill the person could use. Explain the contrast between everyday work and learning; give an example, not only job-search advice.'},
 love:{houses:[7,5],natural:'Venus',divisions:[9],question:'Describe what helps this person feel close and what can cause disagreement, then a specific way to negotiate it; no claim about an existing partner or children.'},
 home:{houses:[4],natural:'Moon',divisions:[4,12],question:'Explain what makes a home feel secure, the real competing obligation or preference, and a relevant household or family decision; not generic cleaning or a quiet corner.'},
 path:{houses:[9,12],natural:'Jupiter',divisions:[20,27,30],question:'Explain what kind of learning, values or practice may be meaningful, how a particular difficulty modifies it, and a relevant experiment.'},
 timing:{houses:[],natural:'Saturn',divisions:[9,10],question:'Explain the actual long and short cycles, their distinct topics and link, and a bounded choice now. Never infer a missing period.'},
 summary:{houses:[1,10,7],natural:'Moon',divisions:[9,10],question:'Connect the most distinctive actual tension to a practical priority. No generic praise or repeated chapter summaries.'}
};
const WORK_EXAMPLES=['independent responsibility and visible ownership','work involving resources, pricing or explanation','writing, building skills, communication or hands-on initiative','designing stable spaces, operations or family-related services','creative problem solving, teaching or developing ideas','diagnosing faults, improving routines, service or resolving difficult tasks','client-facing work, negotiating or collaboration','investigating complex systems, managing shared responsibilities or changes','specialist knowledge, teaching, research or cross-cultural work','leading or owning professional outcomes','networks, coordination or delivering results for a group','research or support behind the scenes, focused independent work'];
const MONEY_EXAMPLES=['income tied to personal initiative','direct management of retained resources','earning through a skill, writing or communication','resources connected with home or family needs','creative or educational projects','regular work, service or problem-solving','client agreements or cooperation','shared obligations, irregular resources or transitions','expertise, education or distant connections','professional activity and responsibility','networks and gains from projects','expenses, private projects or work behind the scenes'];
const HOME_EXAMPLES=['personal control over home decisions','household budgeting and shared values','communicating plans with family','stability and familiar surroundings','space for learning or creative activities','division of household tasks','negotiating living arrangements with another person','clarifying shared ownership and responsibilities','family values, education or distance','work schedules and household responsibilities','support from friends or family networks','privacy, recovery and practical costs of living'];
const LOVE_EXAMPLES=['how individuality fits shared decisions','shared values and money expectations','direct communication and disagreements','home arrangements and security','affection, creativity and shared interests','division of responsibilities and everyday friction','reciprocity and mutual agreements','trust, privacy and shared commitments','compatible values and plans for learning or travel','career schedules and mutual support','social circles and common goals','personal space, rest and distance'];
function equalPart(a:D60Candidate['lagna'],b:D60Candidate['lagna']){
 return a?.name===b.name&&a.sign===b.sign&&a.house===b.house&&a.part===b.part&&a.retrograde===b.retrograde&&a.boundaryDistanceArcseconds===b.boundaryDistanceArcseconds;
}
/** Do not flip the existing false certification flags. Recompute all ten
 * positions from the same D1 source; reject tampering, wrong method/digest,
 * missing or duplicated planets. Exact refers solely to user input policy. */
export function nominalD60(chart:CalculatedChart,exact:boolean):N66D60|null{
 if(!exact||!verifiedVargaSource(chart))return null;
 const src=chart as CalculatedChart&{verification?:ChartVerification;n4D60?:D60Candidate};
 if(!src.verification||!src.n4D60)return null;
 try{
  const a=src.n4D60,b=makeN4D60Candidate(chart,src.verification);
  const keys=['version','sourceVerificationVersion','sourceDigest','sourceMethod','rulesVersion','method','division','symbolicFormulaIndependentReference','symbolicMathScope','birthTimePrecision','continuousTimeStabilityCertified','d60HouseInterpretationEligible','astronomicalCoordinatesPerBirthExternallyCertified','status'] as const;
  if(keys.some(k=>a[k]!==b[k])||!equalPart(a.lagna,b.lagna)||!validSign(a.lagna.sign)||a.planets.length!==9||new Set(a.planets.map(p=>p.name)).size!==9)return null;
  if(b.planets.some(p=>!equalPart(a.planets.find(q=>q.name===p.name)!,p)))return null;
  return {lagna:b.lagna.sign,scope:'nominal_entered_time',planets:b.planets.map(p=>({name:p.name as Planet,sign:p.sign,house:p.house,dignity:dignityOf(p.name as Planet,p.sign)}))};
 }catch{return null;}
}
function compact(p:Pos){return p.name+' '+signs[p.sign-1]+' H'+p.house+(p.dignity==='neutral'?'':' '+p.dignity);}
function localized(p:Pos,lang:Lang){const d=p.dignity==='neutral'?'':lang==='uk'?({own:'власний знак',exalted:'екзальтація',debilitated:'падіння'}[p.dignity]):p.dignity;return PLANET_NAME[p.name][lang]+' — '+SIGN_NAME[p.sign-1][lang]+', '+(lang==='uk'?p.house+'-й дім':'H'+p.house)+(d?', '+d:'');}
export function d60TechnicalRows(d:N66D60,lang:Lang):string[]{
 const uk=lang==='uk';
 return ['D60 ('+(uk?'за введеним точним часом':'for the entered exact time')+'): '+(uk?'Асцендент — ':'Ascendant — ')+SIGN_NAME[d.lagna-1][lang]+'. '+(uk?'Це карта для введеного моменту, а не незалежна перевірка часу народження.':'Chart for the entered moment, not independent birth-time verification.'),
 ...d.planets.map(p=>'D60: '+localized(p,lang)+(uk?'; управління: ': '; rules: ')+Array.from({length:12},(_,i)=>i+1).filter(h=>lord(d.lagna,h)===p.name).join('/')+(uk?'; аспекти: ': '; aspects: ')+(aspectedHouses(p.name,p.house).join('/')||'—'))];
}
/** Select the strongest relevant contrast among all eligible ordinary positions;
 * topic rulers remain primary, no independent-votes or event-score arithmetic. */
export function buildN66Insights(chart:CalculatedChart,lang:Lang,asOf:string|undefined,exact:boolean):{byArea:Record<Area,N66Insight>;d60:N66D60|null}|null{
 const src=verifiedVargaSource(chart);if(!src)return null;
 const f=buildReader10Facts(chart),d60=nominalD60(chart,exact),uk=lang==='uk';
 const at=asOf&&/^\d{4}-\d{2}-\d{2}$/.test(asOf)?Date.parse(asOf+'T12:00:00Z'):NaN;
 const major=chart.dasha.find(p=>Date.parse(p.start)<=at&&at<Date.parse(p.end)),minor=major?.antardashas?.find(p=>Date.parse(p.start)<=at&&at<Date.parse(p.end));
 const byArea={} as Record<Area,N66Insight>;
 for(const [id,spec] of Object.entries(SPECS) as [Area,typeof SPECS[Area]][]){
  const timeNames=id==='timing'&&major&&minor?[major.lord,minor.lord].filter((n):n is Planet=>PLANETS.includes(n as Planet)):[];
  const roles=id==='timing'?timeNames:spec.houses.map(h=>lord(f.lagna.sign,h));
  if(id==='timing'&&timeNames.length!==2){byArea[id]={id:id+'.insight',text:'Personal Insight: No verified current pair; explain that the period cannot be interpreted for this date, without inventing a cycle or predicting outcomes.',display:[],d60:false};continue;}
  const primary=roles[0]||spec.natural;
  const natal=f.planets[primary],secondary=roles[1]||spec.natural;
  const display:string[]=[];
  const roleFacts=[...new Set(roles)].map(n=>{const p=f.planets[n];return compact(p)+' rules '+(p.rules.join('/')||'none');});
  const relevant=PLANETS.filter(n=>n!=='Rahu'&&n!=='Ketu').flatMap(n=>spec.divisions.flatMap(div=>{
   const v=src.charts.find(c=>c.division===div),q=v?.planets.find(p=>p.name===n);if(!q||!v)return [];
   const p:Pos={name:n,sign:q.sign,house:q.house,dignity:dignityOf(n,q.sign)};
   const a=f.planets[n],flip=contrast(a.dignity,p.dignity);
   const score=(n===primary?14:roles.includes(n)?9:n===spec.natural?6:0)+(flip?10:0)+(div===spec.divisions[0]?4:0)+(n===lord(v.lagnaSign,spec.houses[0]||1)?3:0);
   return [{div,p,a,score,flip}];
  })).sort((a,b)=>b.score-a.score||a.div-b.div||PLANETS.indexOf(a.p.name)-PLANETS.indexOf(b.p.name));
  const best=relevant[0];
  const other=relevant.find(x=>x.div!==best?.div&&x.p.name!==best?.p.name);
  const aspects=PLANETS.filter(n=>n!==primary&&aspectedHouses(n,f.planets[n].house).includes(natal.house)).slice(0,2);
  const examples=id==='work'?WORK_EXAMPLES:id==='money'?MONEY_EXAMPLES:id==='home'?HOME_EXAMPLES:id==='love'?LOVE_EXAMPLES:H;
  const fragments:string[]=[spec.question];
  if(id==='timing'&&!timeNames.length)fragments.push('No verified period pair; do not invent timing.');
  else fragments.push((id==='timing'?'Long then short rulers: ':'D1 topic rulers: ')+roleFacts.join('; ')+'. Main link: '+THEMES[primary]+' in '+H[natal.house-1]+'. Possible everyday setting: '+examples[natal.house-1]+'.');
  if(id==='self'){fragments.push('Moon '+compact(f.planets.Moon)+'; actual influences '+(f.aspectsOnMoon.map(p=>p.name).join('/')||'none')+'.');}
  if(id==='money'&&roles.length===3)fragments.push('Savings / earnings / expenses in that order. Earnings setting: '+MONEY_EXAMPLES[f.planets[roles[1]].house-1]+'; expense context: '+H[f.planets[roles[2]].house-1]+'.');
  if(aspects.length&&!(id==='timing'&&!timeNames.length))fragments.push('D1 influences on primary house: '+aspects.map(n=>n+' ('+THEMES[n]+')').join('; ')+'.');
  if(best&&!(id==='timing'&&!timeNames.length)){
   const selected=[best,...(other?[other]:[])];
   fragments.push('Thematic comparison: '+selected.map(x=>'D1 '+compact(x.a)+' vs D'+x.div+' '+compact(x.p)+(x.flip?' [dignity contrast]':'')).join('; ')+'. Explain at least the first comparison in everyday words, not as a label.');
   for(const x of selected)display.push('D1: '+localized(x.a,lang)+' → D'+x.div+': '+localized(x.p,lang)+(x.flip?(uk?' (контраст знакових гідностей)':' (dignity contrast)'):''));
  }
  let usesD60=false;
  if(d60&&!(id==='timing'&&!timeNames.length)){
   const areaHouse=spec.houses[0]||1;
   const p=d60.planets.find(p=>p.name===primary)!;
   const fineLord=d60.planets.find(p=>p.name===lord(d60.lagna,areaHouse))!;
   const candidates=d60.planets.filter(q=>q.name!=='Rahu'&&q.name!=='Ketu'&&(roles.includes(q.name)||q.name===fineLord.name||q.name===spec.natural||q.house===areaHouse)).map(q=>({q,score:(q.name===primary?7:roles.includes(q.name)?5:0)+(q.name===fineLord.name?4:0)+(contrast(f.planets[q.name].dignity,q.dignity)?9:0)+(q.house===areaHouse?3:0)})).sort((a,b)=>b.score-a.score||PLANETS.indexOf(a.q.name)-PLANETS.indexOf(b.q.name));
   const notable=candidates[0]?.q;
   const extra=id==='timing'?d60.planets.filter(q=>timeNames.includes(q.name)):notable?[notable]:[];
   const chosen=[...new Map([p,fineLord,...extra].map(q=>[q.name,q])).values()];
   fragments.push('D60 nominal: lagna '+signs[d60.lagna-1]+'; '+chosen.map(q=>compact(q)+' vs D1 '+compact(f.planets[q.name])).join('; ')+'. Use as a subtle modifier of this topic, never a prediction or independent confirmation.');
   display.push('D60: '+(uk?'Асцендент ':'Ascendant ')+SIGN_NAME[d60.lagna-1][lang]+'; '+chosen.map(q=>localized(q,lang)).join('; ')+'.');
   usesD60=true;
  }
  const role=secondary===primary?'':'; '+THEMES[secondary];
  fragments.push('Lead with a recognizable specific quality, not praise. Translate the link '+THEMES[primary]+role+' into a concrete situation and a low-risk practical choice. Distinguish possibilities from biography.');
  byArea[id]={id:id+'.insight',text:'Personal Insight: '+fragments.join(' '),display,d60:usesD60};
 }
 return {byArea,d60};
}
export const N66_PROMPT='Write a natural Jyotish consultation for a beginner, in the requested language. Return ONLY this JSON object shape: {"chapters":[{"id":"requested id","lead":"Complete sentence.","paragraphs":[{"text":"Complete paragraph.","evidenceIds":["supplied id"]}]}]}. No code fences or extra keys. Read each supplied Personal Insight (insight ID or inside core): it contains actual chart-specific links and selected contrasts, plus editorial possibilities, not facts about the person. Explain what kind of person this may describe, what it means in THIS life area, and a concrete useful choice. In work describe suitable tasks, skills, conditions and motivations, not merely career advice. Preserve meaningful traditional synthesis: name the behavior and both sides of important contrasts. If D60 nominal facts are supplied, integrate their relevant nuance, but never mention technical chart labels, signs, houses or dignity in prose. Never list data or infer an event, diagnosis, biography, wealth or relationship guarantee. No named yogas, financial or medical directives, raw dates, digits, markup or inline source IDs. Use clear, idiomatic everyday language, varied sentence openings, and no empty praise. One short meaningful lead and two compact paragraphs; timing uses the supplied paragraph count and distinguishes both actual cycles and their link. Around 450–650 words for a full report, not a hard maximum; honor each minimum and finish the JSON. Cite every required ID in the paragraphs that use it. A core ID bundles supplied facts. Only requested chapters.';
