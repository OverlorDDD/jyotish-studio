/** N6 additive adapter: original Reader 10 rules and presentation remain the baseline. */
import type {CalculatedChart} from '../../../packages/jyotish-core/src/index.ts';
import {buildReader10,type Reader10Report,type Reader10Chapter} from './reader10.ts';
import {buildReader10Facts,PLANETS,aspectedHouses} from './reader10-facts.ts';
export const N6_VERSION='n6-reader-v1' as const;
type Lang='uk'|'en';
export {timingChapter} from './reader-n6-timing.ts';
import {timingChapter} from './reader-n6-timing.ts';
import {verifiedVargaSource} from './reader-varga-n4.ts';
import {buildVargaIntelligence} from './reader-n63-vargas.ts';
import {buildN64Presentation,renderN64Presentation,reviewN64Text,type N64Presentation} from './reader-n64-quality.ts';
import {PLANET_NAME,SIGN_NAME} from './reader10-texts.ts';
import {buildN65LocalQuality,n65LiteralIssue,n65StyleFlags,type N65LocalQuality} from './reader-n65-quality.ts';
import {n66Enabled,buildN66Insights,d60TechnicalRows,type N66Insight} from './reader-n66-insights.ts';
export const N6_QUALITY_VERSION=process.env.GALAXIORA_N65_LEGACY==='1'?'n6-quality-5':n66Enabled()?'n6-quality-9':'n6-quality-8';
export function buildN6Reader(chart:CalculatedChart,lang:Lang,asOf:string,exactTime:boolean):Reader10Report|null{
 const base=buildReader10(exactTime?chart:{...chart,n4D60:undefined} as CalculatedChart,lang);
 if(!base)return null;
 const chapters=[...base.chapters.slice(0,-1),timingChapter(chart,lang,asOf),base.chapters[base.chapters.length-1]];
 const analysis=buildVargaIntelligence(chart,lang,exactTime,asOf);
 const insights=n66Enabled()?buildN66Insights(chart,lang,asOf,exactTime):null;
 return {...base,chapters:chapters.map(c=>{
  const display=c.details&&analysis?buildN64Presentation(chart,lang,c,analysis,asOf):undefined;
  if(insights&&c.details){
   const keep=(t:string)=>!/^D60\b/u.test(t);
   const paragraphs=c.details.paragraphs.filter(keep);
   const rows=display?renderN64Presentation(display).filter(keep):paragraphs;
   if(c.id==='path'&&insights.d60){const full=d60TechnicalRows(insights.d60,lang);paragraphs.push(...full);rows.push(...full);}
   return {...c,details:{...c.details,paragraphs,compact:rows}};
  }
  return display&&c.details?{...c,details:{...c.details,compact:renderN64Presentation(display)}}:c;
 })};
}
type Evidence={id:string;text:string};
type BriefChapter={id:string;lead:string;paragraphs:string[];evidence:Evidence[];required:string[];minWords:number;minParagraphs:number;presentation?:N64Presentation;localQuality?:N65LocalQuality;insight?:N66Insight};
export type N6Brief={version:typeof N6_VERSION;language:Lang;chapters:BriefChapter[];context:Evidence[]};
export function buildN6Brief(reader:Reader10Report,chart?:CalculatedChart,asOf?:string):N6Brief{
 const context:Evidence[]=[];
 const uk=reader.language==='uk';
 const allowD60=Boolean(reader.chapters.find(c=>c.id==='path')?.details?.paragraphs.some(p=>/D60\s*\(/.test(p)));
 const analysis=chart?buildVargaIntelligence(chart,reader.language,allowD60,asOf):null;
 const insights=chart&&n66Enabled()?buildN66Insights(chart,reader.language,asOf,allowD60):null;
 const localQuality=chart&&analysis&&process.env.GALAXIORA_N65_LEGACY!=='1'?buildN65LocalQuality(chart,reader.language,!insights&&Boolean(analysis.d60)):undefined;
 // Shared chart-specific patterns, only from the same source-bound calculation.
 // Never send birth input, degrees of birth, coordinates, name or place.
 if(chart&&verifiedVargaSource(chart)){
  const f=buildReader10Facts(chart),all=PLANETS.map(n=>f.planets[n]);
  const label=(p:typeof all[number])=>PLANET_NAME[p.name][reader.language];
  const description=(p:typeof all[number])=>label(p)+', '+SIGN_NAME[p.sign-1][reader.language]+', '+(uk?p.house+'-й дім':'house '+p.house)+(p.rules.length?(uk?', управитель домів ':', rules houses ')+p.rules.join('/'):'')+(p.dignity==='exalted'?(uk?', екзальтація':', exalted'):p.dignity==='debilitated'?(uk?', падіння':', debilitated'):p.dignity==='own'?(uk?', власний знак':', own sign'):'');
  const clusters=Array.from({length:12},(_,i)=>all.filter(p=>p.house===i+1)).filter(g=>g.length>=2).sort((a,b)=>b.length-a.length);
  for(const g of clusters.slice(0,3)){
   context.push({id:'shared.cluster'+g[0].house,text:(uk?'D1: концентрація в одному цілознаковому домі (не обов’язково тісне з’єднання): ':'D1 concentration (same whole-sign house, not necessarily close): ')+g.map(description).join('; ')+'.'});
   const pairs=g.flatMap((a,i)=>g.slice(i+1).map(b=>({a,b,d:Math.abs(a.degrees-b.degrees)}))).sort((a,b)=>a.d-b.d).filter(p=>p.d<=8).slice(0,3);
   for(const q of pairs)context.push({id:'shared.pair'+q.a.name+q.b.name,text:(uk?'D1: близькість у знаку ':'D1 same-sign proximity ')+label(q.a)+' / '+label(q.b)+' '+q.d.toFixed(2)+'°'+(uk?'; редакційний поріг близькості, не підтвердження йоги чи спалення.':'; editorial proximity threshold only, not a certified yoga or combustion.')});
  }
  context.push({id:'shared.d1Factors',text:(uk?'D1: усі грахи, їх управління й класичні аспекти на доми: ':'D1: all grahas, lordships and classical aspects to houses: ')+all.map(p=>description(p)+(uk?', аспекти на доми ':', aspects houses ')+(aspectedHouses(p.name,p.house).join('/')||'—')).join('; ')+'.'});
  context.push({id:'shared.lagnaChain',text:(uk?'D1: ланцюжок диспозиторів управителя лагни: ':'D1 lagna lord dispositor sequence: ')+f.lagnaLordChain.map(n=>description(f.planets[n])).join(' -> ')+'.'});
  const major=all.filter(p=>p.rules.some(h=>[1,2,4,5,7,9,10,11,12].includes(h)));
  context.push({id:'shared.lordships',text:(uk?'D1: тематичні управителі: ':'D1 thematic rulers: ')+major.map(p=>label(p)+' '+p.rules.join('/')+'→'+p.house).join('; ')+'.'});
  if(f.yogakaraka)context.push({id:'shared.yogakaraka',text:(uk?'D1: йога-карака: ':'D1 yogakaraka: ')+description(f.yogakaraka)+'.'});
  if(f.aspectsOnMoon.length)context.push({id:'shared.moonAspects',text:(uk?'D1: класичні цілознакові аспекти на Місяць: ':'D1 classical whole-sign aspects on Moon: ')+f.aspectsOnMoon.map(description).join('; ')+'.'});
 }
 if(analysis)context.push(...analysis.patterns);
 return {version:N6_VERSION,language:reader.language,context,chapters:reader.chapters.map(c=>{
  const sourceRows=insights&&c.id==='path'&&insights.d60?(c.details?.paragraphs||[]).filter(t=>!d60TechnicalRows(insights.d60!,reader.language).includes(t)):c.details?.paragraphs||[];
  const evidence:Evidence[]=sourceRows.flatMap(text=>text.split(/\s+(?=D(?:2|3|4|7|9|10|12|16|20|24|27|30|40|45|60)\s*\()/u)).map((text,i)=>({id:c.id+'.'+i,text:c.id==='timing'?text.replace(/\b\d{4}-\d{2}-\d{2}\b/g,'[period boundary]'):text})).filter(e=>!/^D60\s*\(/.test(e.text));
  if(!evidence.length){
   if(c.id==='summary'&&context.length){
    for(const item of context.filter(e=>['shared.lagnaChain','shared.lordships','shared.moonAspects','shared.yogakaraka'].includes(e.id)||e.id.startsWith('shared.cluster')))evidence.push({id:'summary.'+evidence.length,text:item.text});
   }
   if(!evidence.length)evidence.push({id:c.id+'.reader',text:uk?'Немає окремих підтверджених фактів цього розділу. Не вигадуйте їх.':'No separate verified facts for this chapter. Do not invent them.'});
  }
  const richTiming=c.id==='timing'&&Boolean(c.details)&&evidence.length>=5;
  const core=evidence.slice(0,richTiming?5:2);
  const dominant=context.find(e=>e.id.startsWith('shared.cluster'));
  if(dominant&&['self','path'].includes(c.id))core.push(dominant);
  const chain=context.find(e=>e.id==='shared.lagnaChain');
  if(c.id==='self'&&chain)core.push(chain);
  if(c.id==='money'&&chart&&analysis){
   const f=buildReader10Facts(chart),rows=[2,11,12].map(h=>PLANETS.map(n=>f.planets[n]).find(p=>p.rules.includes(h))!);
   const fact={id:'money.resources',text:(uk?'D1: накопичення / надходження / витрати: ':'D1: savings / gains / expenditure: ')+rows.map((p,i)=>[2,11,12][i]+': '+PLANET_NAME[p.name][reader.language]+' → '+p.house+(p.dignity!=='neutral'?', '+(uk?{own:'власний знак',exalted:'екзальтація',debilitated:'падіння'}[p.dignity]:p.dignity):'')).join('; ')+'.'};
   evidence.push(fact);core.push(fact);
  }
  if(c.id==='summary'&&dominant&&!core.some(e=>e.text===dominant.text))core.push(dominant);
  for(const division of c.id==='work'?[10,24]:c.id==='love'?[9,7]:c.id==='money'?[2,16]:c.id==='home'?[4,12]:c.id==='path'?[20,3]:[]){
   const item=evidence.find(e=>e.text.includes('D'+division+' ('));if(item&&!core.includes(item))core.push(item);
  }
  const thematic=analysis?.byArea[c.id as keyof typeof analysis.byArea]||[];
  evidence.push(...thematic,...(c.id==='timing'?analysis?.timing||[]:[]),...(c.id==='path'&&analysis?.d60?[analysis.d60]:[]));
  // One new thematic comparison is mandatory for each relevant life chapter; the rest remain available.
  // Do not make optional D60 or unavailable timing a gate for an otherwise valid report.
  const primary={money:2,work:10,love:9,home:4,path:20} as const;
  if(c.id in primary){const item=thematic.find(e=>e.id===c.id+'.v'+primary[c.id as keyof typeof primary]);if(item)core.push(item);}
  const insight=insights?.byArea[c.id];
  if(insight){
   const selected={id:insight.id,text:insight.text};
   evidence.push(selected);
   // N66 deliberately selects, rather than appends to, the old mandatory
   // packet. Keep every original fact locally; send the central topic
   // evidence plus the source-bound insight. Avoid spending free TPM on
   // repeated placements and forcing the model to paraphrase every chart.
   const retained:Evidence[]=[];
   if(c.id in primary){
    const item=thematic.find(e=>e.id===c.id+'.v'+primary[c.id as keyof typeof primary]);
    if(item)retained.push(item);
   }else if(c.id==='self'){
    if(chain)retained.push(chain);
    if(dominant)retained.push(dominant);
   }else if(c.id==='summary'){
    if(dominant)retained.push(dominant);
    else if(evidence[0])retained.push(evidence[0]);
   }else if(c.id==='timing'){
    // Period names and actual direct/indirect relation are non-negotiable.
    // Dates were already scrubbed above.
    if(richTiming){
     retained.push(...evidence.slice(0,2));
     const relation=evidence.find(e=>/^(?:Зв’язок управителів періодів|Relationship between period rulers):/u.test(e.text));
     if(relation)retained.push(relation);
     else retained.push(...evidence.slice(2,5));
    }else if(evidence[0])retained.push(evidence[0]);
   }
   core.splice(0,core.length,selected,...retained);
  }
  const presentation=chart&&analysis?buildN64Presentation(chart,reader.language,c,analysis,asOf,context,evidence):undefined;
  const item:BriefChapter={id:c.id,lead:c.lead,paragraphs:c.paragraphs,evidence,required:[...new Set(core.map(e=>e.id))],minWords:richTiming?(localQuality?50:85):c.id==='summary'||!c.details?20:30,minParagraphs:richTiming?3:2};
  // Local-only exact proof (including dates) is never serializable or copied
  // into provider requests, even via an accidental generic JSON.stringify.
  if(presentation)Object.defineProperty(item,'presentation',{value:presentation,enumerable:false});
  if(localQuality)Object.defineProperty(item,'localQuality',{value:localQuality,enumerable:false});
  if(insight)Object.defineProperty(item,'insight',{value:insight,enumerable:false});
  return item;
 })};
}
export const N6_PROMPT='You are an expert Parashari Jyotish interpreter and careful Ukrainian/English editor. Return ONLY JSON {"chapters":[{"id":"self","lead":"A complete sentence.","paragraphs":[{"text":"A complete paragraph.","evidenceIds":["self.0","self.1"]}]}]}. Include all eight supplied chapter IDs exactly once in order. Each chapter uses its listed required evidence IDs across its paragraphs, plus any useful optional local evidence or shared context. Other chapters’ local IDs are not allowed. Shared facts must be used only where they actually explain the topic. Do not calculate or invent facts. Write an original consultation from the supplied evidence, not a placement-by-placement paraphrase. Start each chapter with its most distinctive conclusion. Explain a specific interaction and its everyday implication. If the supplied facts establish a debilitated lagna dispositor, explain it in self; explain supplied thematic dignity contrasts in their own chapters and the actual D1 link of both dasha rulers in timing; distinguish indirect links. Never equate Hora category with savings ability. If eligible D60 adds a distinct contrast, state it conditionally in the existing path chapter. Prefer concrete examples over praise. Use the strongest verified concentration and dispositor links where relevant, without treating a shared whole-sign house as a close conjunction. Assess functional lordships and dignity in context; a favorable aspect does not cancel every challenge. Do not turn a placement into a fixed profession, guaranteed marriage, wealth or family history. Use concrete, chart-specific everyday situations as possibilities, not biography. In money distinguish earning opportunities from retention and effort; in work connect abilities, work conditions and skills; in love explain needs and reciprocal responsibilities rather than asserting facts about a partner; in home distinguish security from professional ambition. In path reconcile opportunity with sustained effort. The summary must connect the dominant pattern, its main tension and a concrete practical focus, not repeat headings or generic praise. Use divisional evidence as a modifier of the natal theme, not an independent prediction. Each thematic .v evidence was selected from all nine grahas, not merely the first planet. Explain the strongest relationship or contrast between those placements and D1; a repeated sign across vargas is correlated evidence, not independent confirmation. For Hora use only Sun/Moon categories, never ordinary sign dignity or houses. For conditional D60 use only supplied sign comparisons, never houses, ascendant or karma claims. Do not invent a conclusion for every chart; integrate relevant supporting vargas without enumerating them. Analyze partnership and creativity, career and education, resources and comfort, home and family, spiritual practice and resilience through the corresponding supplied chart evidence. Do not treat editorial strength labels as classical guarantees. In timing, distinguish the long cycle from the current shorter cycle, synthesize both rulers’ actual D1 houses and lordships, discuss the specific interaction and aspects or verified D9/D10 evidence when relevant, and end with a realistic low-risk practical focus. For a supplied timing chapter with minimum 85 words write 3–4 paragraphs and aim for 100–140 words. If a period is unavailable, do not infer it. For other chapters write 2–3 paragraphs with a distinctive lead. Aim for 520–700 words total. Plain natural language: use no digits in lead or paragraph text. Describe divisional evidence by its life theme, never by its technical label. Put the exact evidence IDs only in evidenceIds arrays, never inline. Do not use raw dates, technical jargon, Markdown, links or HTML in prose; the server renders technical facts separately. D60 only as a supplied provisional sign comparison, never a boundary warning as evidence for personality. No guaranteed outcomes, invented biography, past lives, medical or investment directives. Avoid empty praise, repeated stock phrases and automatic fatalism. Proofread Ukrainian case agreement. Only the JSON object, no commentary.';
/** Evidence-only input for both providers. Local prose remains in memory for comparison, never in the prompt. */
export function n6ProviderPayload(brief:N6Brief,_compact:boolean):string{
 return JSON.stringify({...brief,chapters:brief.chapters.map(({lead,paragraphs,presentation,localQuality,insight,...chapter})=>chapter)});
}
export const N6_COMPACT_PROMPT='Return 400–520 words total. Keep the current life period at 85–110 words when required; use three concise paragraphs there. Prioritize the required IDs and the strongest shared connections over repeating all optional facts. The full JSON object must finish.';
type Draft={id:string;lead:string;paragraphs:{text:string;evidenceIds:string[]}[]};
/** Only harmless typography is normalized. Technical claims, digits, markup,
 * unsupported planets and evidence violations are never normalized away. */
function prose(x:unknown,max:number,technical?:ReadonlySet<number>):{text:string;reason:string}{
 if(typeof x!=='string')return {text:'',reason:'plain_type'};
 let text=x.trim().replace(/\s+/gu,' ');
 if(text.length<15||text.length>max)return {text:'',reason:'plain_length'};
 if(technical){
  // Numerical typography is not a factual error. Allow ordinary numerals and
  // chart references present in this chapter's verified evidence. Do not allow
  // an unavailable divisional chart, inline source IDs, exact dates or invented
  // numerical precision. This is not a semantic fact checker.
  for(const m of text.matchAll(/(?<![\p{L}\p{N}])(?:D|Д)[ -]?(\d{1,3})(?![\p{L}\p{N}])/giu)){
   if(!technical.has(Number(m[1])))return {text:'',reason:'plain_unknown_division'};
  }
  if(!technical.has(60)&&/Shashtia?msha|Shashtiamsa|Шаштіамш|Шаштьямш/iu.test(text))return {text:'',reason:'plain_unknown_division'};
  if(/\b(?:19|20)\d{2}\b|\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b|\d\s*[%°′″]|(?:[$€₴]\s*\d)|\b(?:self|money|work|love|home|path|timing|summary|shared)\.(?:v?\d+|[a-z][a-z0-9]*)\b/iu.test(text))return {text:'',reason:'plain_numeric_claim'};
 }else if(/[\p{N}]/u.test(text))return {text:'',reason:'plain_digits'};
 if(/[<>#\x60\[\]{}*]|https?:/iu.test(text))return {text:'',reason:'plain_markup'};
 if(/\b(?:Pluto|Uranus|Neptune|Chiron|Lilith)\b|Плутон|Уран|Нептун|Хірон|Ліліт/iu.test(text))return {text:'',reason:'plain_unsupported_planet'};
 if(!/[.!?…]["”»’)]?$/u.test(text)){
  // A complete JSON string with missing terminal punctuation is not truncated
  // transport. The caller still rejects finish_reason=length unconditionally.
  if(/\p{L}["”»’)]?$/u.test(text)&&text.length<max)text=text.replace(/(["”»’)]?)$/u,'.$1');
  else return {text:'',reason:'plain_ending'};
 }
 return {text,reason:'ok'};
}
/** Detect near-verbatim reuse even if the model merges or splits paragraphs. */
function copiedProse(original:Reader10Chapter,lead:string,paragraphs:string[]):boolean{
 const tokens=(s:string)=>s.toLowerCase().match(/[\p{L}]+/gu)||[];
 const old=tokens([original.lead,...original.paragraphs].join(' ')),next=tokens([lead,...paragraphs].join(' '));
 if(old.length<25||next.length<25)return false;
 const grams=(w:string[])=>w.slice(0,-4).map((_,i)=>w.slice(i,i+5).join(' '));
 const known=new Set(grams(old)),candidate=grams(next);
 return candidate.filter(g=>known.has(g)).length/candidate.length>=0.72;
}
type Validation={reader:Reader10Report|null;reason:string;chapter?:Reader10Chapter['id']};
function decode(raw:string):{chapters:unknown[]}|null{
 if(raw.length>36000)return null;
 try{
  const trimmed=raw.trim().replace(/^\uFEFF/,'');
  const fenced=trimmed.match(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i);
  const x=JSON.parse(fenced?fenced[1]:trimmed) as {chapters?:unknown}|null;
  return Array.isArray(x?.chapters)?{chapters:x.chapters}:null;
 }catch{return null;}
}
export function inspectN6Response(raw:string,reader:Reader10Report,brief:N6Brief,repairProbe=false,groqPresentation=false):Validation{
 let chapter:Reader10Chapter['id']|undefined;
 const fail=(reason:string):Validation=>({reader:null,reason,...(chapter?{chapter}:{})});
 if(raw.length>36000)return fail('oversized');
 const x=decode(raw);
 if(!x)return fail('json_syntax');
 const chapters=x.chapters;
 if(!Array.isArray(chapters)||chapters.length!==reader.chapters.length)return fail('chapter_count');
 const seen=new Set<string>(),result:Reader10Chapter[]=[];
 let modified=0;
 const words=(s:string)=>s.trim().split(/\s+/u).length;
 const norm=(s:string)=>s.toLowerCase().replace(/\s+/g,' ').trim();
 for(let i=0;i<reader.chapters.length;i++){
  const original=reader.chapters[i],c=chapters[i] as Draft|null,spec=brief.chapters[i];
  chapter=original.id;
  const allowed=new Set([...spec.evidence,...brief.context].filter(e=>!spec.localQuality||e.id!=='path.v60').map(e=>e.id));
  const technical=groqPresentation?new Set([...spec.evidence,...brief.context].flatMap(e=>[...e.text.matchAll(/\bD(\d{1,3})\b/g)].map(m=>Number(m[1])))):undefined;
  if(technical&&(spec.localQuality||!spec.evidence.some(e=>e.id==='path.v60')))technical.delete(60);
  if(!c||c.id!==original.id)return fail('chapter_order');
  const lead=prose(c.lead,350,technical);if(lead.reason!=='ok')return fail(lead.reason);
  const d60Allowed=!spec.localQuality&&spec.evidence.some(e=>e.id==='path.v60');
  const unsupportedD60=(text:string)=>!d60Allowed&&/Шаштіамш|Шаштьямш|Shashtia?msh|Shashtiams|sixtieth divisional chart/iu.test(text);
  if(unsupportedD60(lead.text))return fail('plain_unknown_division');
  if(spec.localQuality){const issue=n65LiteralIssue(lead.text,spec.localQuality);if(issue)return fail(issue);}
  if(!Array.isArray(c.paragraphs)||c.paragraphs.length<spec.minParagraphs||c.paragraphs.length>(spec.minParagraphs===3?4:3))return fail('chapter_shape');
  const normalizedLead=norm(lead.text);if(seen.has(normalizedLead))return fail('repeated_text');seen.add(normalizedLead);
  const all=new Set<string>(),paragraphs:string[]=[];
  for(const p of c.paragraphs){
   const checked=prose(p?.text,1300,technical);if(checked.reason!=='ok')return fail(checked.reason);
   if(unsupportedD60(checked.text))return fail('plain_unknown_division');
   if(spec.localQuality){const issue=n65LiteralIssue(checked.text,spec.localQuality);if(issue)return fail(issue);}
   paragraphs.push(checked.text);
   if(!Array.isArray(p.evidenceIds)||!p.evidenceIds.length||p.evidenceIds.some(id=>typeof id!=='string'||!allowed.has(id)))return fail('unknown_evidence');
   for(const id of p.evidenceIds)all.add(id);
   const normalized=norm(checked.text);if(seen.has(normalized))return fail('repeated_text');seen.add(normalized);
  }
  if(spec.required.some(id=>!all.has(id)))return fail('missing_required_evidence');
  if(words([lead.text,...paragraphs].join(' '))<spec.minWords)return fail('thin_chapter');
  // Reject a verbatim classical copy: never label unmodified local prose as an AI enhancement.
  const changed=norm(lead.text)!==norm(original.lead)||norm(paragraphs.join('\n'))!==norm(original.paragraphs.join('\n'));
  if(copiedProse(original,lead.text,paragraphs))return fail('near_copy');
  if(changed)modified++;
  if(!changed&&spec.minParagraphs===3)return fail('unchanged_timing');
  const shared=[...new Set([...brief.context.filter(e=>all.has(e.id)),...spec.evidence.filter(e=>all.has(e.id)&&!e.id.endsWith('.insight')&&(original.id==='summary'&&!original.details||/\.v\d+$/.test(e.id)))].map(e=>e.text))];
  const details=shared.length?{paragraphs:[...(original.details?.paragraphs||[]),...shared],basis:original.details?.basis||(reader.language==='uk'?'Основа: перевірені спільні закономірності D1.':'Basis: verified shared D1 patterns.'),links:original.details?.links||[]}:original.details;
  let compact=spec.presentation&&details?{...details,compact:renderN64Presentation(spec.presentation,all)}:details;
  if(spec.insight){
   const baseRows=original.details?.compact||original.details?.paragraphs||[];
   const selected=(compact?.compact||compact?.paragraphs||[]).filter(t=>!/^D60\b/u.test(t));
   const rows=[...new Set([...baseRows,...selected,...spec.insight.display])];
   compact={paragraphs:[...new Set([...(details?.paragraphs||[]),...spec.insight.display])],basis:original.details?.basis||(reader.language==='uk'?'Основа: перевірені розрахунки.':'Basis: verified calculations.'),links:original.details?.links||[],compact:rows};
  }
  const citations=c.paragraphs.map(p=>[...p.evidenceIds]);
  // The local, clearly labelled note is composed only after the provider
  // draft passes all existing checks. It is not provider prose or a retry.
  if(!repairProbe&&original.id==='path'&&spec.localQuality?.d60Note&&spec.evidence.some(e=>e.id==='path.v60')){
   paragraphs.push(spec.localQuality.d60Note);
   citations.push(['path.v60']);
  }
  result.push({...original,details:compact,lead:lead.text,paragraphs,evidenceIds:citations});
 }
 chapter=undefined;
 if(!repairProbe&&modified<Math.ceil(reader.chapters.length/2))return fail('unchanged_classic');
 return {reader:{...reader,chapters:result},reason:'ok'};
}
/** A last-resort local chapter replacement, never a rewrite of a wrong
 * number in otherwise unsupported model prose. Only one literal semantic
 * error or one short timing chapter is eligible; the other seven chapters must pass the existing full
 * cross-document validator as a group. Keep provenance visible in prose. */
export function recoverN65SemanticChapter(raw:string,reader:Reader10Report,brief:N6Brief,groqPresentation=false):{reader:Reader10Report;id:Reader10Chapter['id']}|null{
 if(!brief.chapters.every(c=>c.localQuality)||reader.chapters.length!==8||brief.chapters.length!==8)return null;
 const x=decode(raw);if(!x||x.chapters.length!==8)return null;
 const decision=inspectN6Repair(raw,reader,brief,groqPresentation).repair;
 if(!decision||decision.ids.length!==1)return null;
 const issue=decision.issues[0].split(':')[1];
 if(!issue?.startsWith('semantic_')&&!(decision.ids[0]==='timing'&&issue==='thin_chapter'))return null;
 const id=decision.ids[0];
 // A synthesis can depend on any of the other themes; never silently
 // salvage an unvalidated summary or an unverified chart source.
 const i=reader.chapters.findIndex(c=>c.id===id);
 if(i<0)return null;
 const original=reader.chapters[i],spec=brief.chapters[i];
 const accepted=inspectN6Response(JSON.stringify({chapters:x.chapters.filter((_,j)=>j!==i)}),
  {...reader,chapters:reader.chapters.filter((_,j)=>j!==i)},
  {...brief,chapters:brief.chapters.filter((_,j)=>j!==i)},false,groqPresentation);
 if(!accepted.reader)return null;
 // Structural/evidence errors in the rejected draft must not leak into
 // the recovered output. Use only the original trusted Reader chapter.
 const uk=reader.language==='uk';
 const paragraphs=[...original.paragraphs];
 if(id==='path'&&spec.localQuality?.d60Note&&spec.evidence.some(e=>e.id==='path.v60'))paragraphs.push(spec.localQuality.d60Note);
 const restoredDetails=spec.insight?{paragraphs:[...new Set([...(original.details?.paragraphs||[]),...spec.insight.display])],basis:original.details?.basis||(uk?'Основа: перевірені розрахунки.':'Basis: verified calculations.'),links:original.details?.links||[],compact:[...new Set([...(original.details?.compact||original.details?.paragraphs||[]),...spec.insight.display])]}:original.details;
 const local:Reader10Chapter={...original,details:restoredDetails,lead:(uk?'Локальний Reader: ':'Local Reader: ')+original.lead,paragraphs};
 const chapters=[...accepted.reader.chapters];chapters.splice(i,0,local);
 return {reader:{...reader,chapters},id};
}
export function reviewN64Report(reader:Reader10Report,brief:N6Brief):string[]{
 if(brief.chapters.some(c=>c.localQuality))return reader.chapters.flatMap(c=>n65StyleFlags([c.lead,...c.paragraphs].join(' ')).map(flag=>c.id+'_n65_'+flag));
 return reviewN64Text(reader,brief);
}
export function parseN6Response(raw:string,reader:Reader10Report,brief:N6Brief):Reader10Report|null{
 return inspectN6Response(raw,reader,brief).reader;
}

export type N6Repair={brief:N6Brief;original:unknown[];ids:Reader10Chapter['id'][];issues:string[]};
export type N6RepairDecision={repair:N6Repair|null;reason:'ready'|'invalid_document'|'chapter_order'|'no_local_failure'|'cross_document_failure'};
/** Repair the failed chapters in one bounded request. No rejected prose
 * is sent back to any provider. The combined result must pass the full gate. */
export function inspectN6Repair(raw:string,reader:Reader10Report,brief:N6Brief,groqPresentation=false):N6RepairDecision{
 const x=decode(raw);
 if(!x||x.chapters.length!==reader.chapters.length)return {repair:null,reason:'invalid_document'};
 const ids:Reader10Chapter['id'][]=[],issues:string[]=[];
 const accepted:unknown[]=[],acceptedOriginal:Reader10Chapter[]=[],acceptedSpecs:BriefChapter[]=[];
 for(let i=0;i<reader.chapters.length;i++){
  const c=reader.chapters[i],draft=x.chapters[i] as Draft|null;
  if(!draft||draft.id!==c.id)return {repair:null,reason:'chapter_order'};
  const check=inspectN6Response(JSON.stringify({chapters:[...accepted,draft]}),{...reader,chapters:[...acceptedOriginal,c]},{...brief,chapters:[...acceptedSpecs,brief.chapters[i]]},true,groqPresentation);
  if(check.reader){accepted.push(draft);acceptedOriginal.push(c);acceptedSpecs.push(brief.chapters[i]);continue;}
  // Regenerate the entire invalid chapter from trusted input, including when
  // the model hallucinated an evidence ID. Never send or accept its bad prose.
  // Up to all eight chapters may need correction: the retry count, time and
  // output tokens, not an arbitrary three-chapter cutoff, bound this work.
  ids.push(c.id);issues.push(c.id+':'+check.reason);
 }
 if(!ids.length){
  const whole=inspectN6Response(raw,reader,brief,false,groqPresentation);
  if(whole.reader)return {repair:null,reason:'no_local_failure'};
  // All chapters individually valid but the document is too close to classic.
  return {repair:null,reason:'cross_document_failure'};
 }
 return {repair:{brief:{...brief,chapters:brief.chapters.filter(c=>ids.includes(c.id as Reader10Chapter['id']))},original:x.chapters,ids,issues},reason:'ready'};
}
export function planN6Repair(raw:string,reader:Reader10Report,brief:N6Brief):N6Repair|null{
 return inspectN6Repair(raw,reader,brief).repair;
}
/** Reorder only an exact, unique set of requested replacement IDs. Never
 * accept extra chapters or infer a missing ID. The full validator follows. */
export function inspectN6RepairResponse(raw:string,repair:N6Repair):{merged:string|null;reason:'ok'|'json_syntax'|'chapter_count'|'chapter_ids'}{
 const x=decode(raw);
 if(!x)return {merged:null,reason:'json_syntax'};
 if(x.chapters.length!==repair.ids.length)return {merged:null,reason:'chapter_count'};
 const updated=new Map<string,unknown>();
 for(const c of x.chapters){
  const id=(c as Draft|null)?.id;
  if(typeof id!=='string'||!repair.ids.includes(id as Reader10Chapter['id'])||updated.has(id))return {merged:null,reason:'chapter_ids'};
  updated.set(id,c);
 }
 return {merged:JSON.stringify({chapters:repair.original.map(c=>updated.get((c as Draft).id)??c)}),reason:'ok'};
}
export function mergeN6Repair(raw:string,repair:N6Repair):string|null{
 return inspectN6RepairResponse(raw,repair).merged;
}
/** D60 local note is not provider evidence in N6.5; keep the original brief
 * intact for the local proof and existing repair validator. */
export function n65ProviderBrief(brief:N6Brief):N6Brief{
 if(n66Enabled()&&brief.chapters.some(c=>c.evidence.some(e=>e.id===c.id+'.insight'))){
  const keep=new Set(brief.chapters.flatMap(c=>c.required));
  const shared=new Map(brief.context.map(e=>[e.id,e]));
  // Move shared facts into each requesting chapter, so packet packing does not also transmit a redundant global copy.
  return {...brief,context:[],chapters:brief.chapters.map(c=>({...c,evidence:[...c.evidence.filter(e=>e.id!=='path.v60'&&keep.has(e.id)),...c.required.flatMap(id=>shared.has(id)&&!c.evidence.some(e=>e.id===id)?[shared.get(id)!]:[])]}))};
 }
 return {...brief,chapters:brief.chapters.map(c=>({...c,evidence:c.evidence.filter(e=>e.id!=='path.v60')}))};
}
/** Short request-specific contract. Only provider-visible facts are used. */
export function n6OutputContract(brief:N6Brief):string{
 const ids=brief.chapters.map(c=>c.id);
 const d60=brief.chapters.some(c=>c.id==='path'&&c.evidence.some(e=>e.id==='path.v60'));
 const insight=n66Enabled()&&brief.chapters.some(c=>c.evidence.some(e=>e.text.includes('Personal Insight: ')));
 if(insight)return 'Return exactly '+ids.length+' chapter objects in this order: '+ids.join(', ')+'. Use each required ID in evidenceIds. A core packet contains supporting facts and a Personal Insight; explain the selected actual relationship, not every supporting placement. Keep technical labels, dates and D60 names out of prose. No other chapters.';
 return 'Return exactly '+ids.length+' chapter objects in this order: '+ids.join(', ')+'. No other chapters. For each chapter use every ID in its required array in the evidenceIds arrays of the paragraphs that actually discuss those facts. An ID ending .core represents a supplied bundle: discuss its constituent facts and cite the bundle. Never write evidence IDs or their labels in lead or paragraph text. Do not copy dates, degrees, percentages or money amounts into prose. '+(d60?'Only path may discuss the supplied conditional D60 sign comparison; omit it from every other chapter.':'Do not mention D60 or its traditional names in any chapter.');
}
export const N6_REPAIR_PROMPT='Return ONLY JSON {"chapters":[{"id":"requested chapter id","lead":"A complete sentence.","paragraphs":[{"text":"A complete paragraph.","evidenceIds":["provided evidence id"]}]}]}. Return only the requested chapters in the supplied order. Use their required evidence IDs, minimum words and paragraph counts. Do not invent or recalculate facts. Write original analysis from verified facts. Explain competing factors, dignity contrasts and direct vs indirect relationships; give a concrete everyday implication. If path is requested and its supplied facts include D60, a distinct contrast may be stated conditionally in path only; otherwise omit D60 entirely. Hora category alone does not establish savings ability; and do not promise wealth, marriage, career success or other outcomes, and retain the distinct long and short current periods if timing is requested. Use three concise paragraphs and 85–110 words for rich timing. Other chapters use two or three paragraphs. Use ordinary prose: no digits at all in lead or text, no chart labels or evidence citations in prose, no dates, links, Markdown, HTML or unsupported planets. Describe a chart factor by its life theme rather than writing its technical label. Put the exact evidence IDs only in evidenceIds arrays. Never copy their labels or technical notation into prose. End all prose with punctuation. No guaranteed events, fabricated biography, medical or investment directives. Do not return other chapters.';

/** Use an English fact representation for Groq's smaller token budget when
 * source IDs and required sets match exactly. Output language is unchanged.
 * The local original-language brief remains the validation/proof authority. */
export function groqN6Brief(brief:N6Brief,chart:CalculatedChart,asOf:string):N6Brief{
 if(brief.language==='en')return brief;
 const exact=brief.chapters.some(c=>c.insight?.d60||c.evidence.some(e=>e.id==='path.v60'));
 const english=buildN6Reader(chart,'en',asOf,exact);
 if(!english)return brief;
 const alternate=buildN6Brief(english,chart,asOf);
 const same=(a:string[],b:string[])=>a.length===b.length&&a.every((x,i)=>x===b[i]);
 if(!same(brief.context.map(e=>e.id),alternate.context.map(e=>e.id))||
  !same(brief.chapters.map(c=>c.id),alternate.chapters.map(c=>c.id)))return brief;
 for(let i=0;i<brief.chapters.length;i++){
  const a=brief.chapters[i],b=alternate.chapters[i];
  if(!same(a.evidence.map(e=>e.id),b.evidence.map(e=>e.id))||!same(a.required,b.required)||a.minWords!==b.minWords||a.minParagraphs!==b.minParagraphs)return brief;
 }
 return {...alternate,language:brief.language};
}
/** Retain every thematic and required evidence ID, but remove duplicate text
 * where the same exact fact already appears in the shared context. */
export function groqN6Payload(brief:N6Brief):string{
 const shared=new Map(brief.context.map(e=>[e.text,e.id]));
 return JSON.stringify({...brief,chapters:brief.chapters.map(({lead,paragraphs,presentation,localQuality,insight,...c})=>({...c,evidence:c.evidence.map(e=>{
  const ref=shared.get(e.text);return ref?{id:e.id,text:'Same verified fact as '+ref}:e;
 })}))});
}
export const N631_GROQ_PROMPT='Return ONLY JSON {"chapters":[{"id":"requested id","lead":"Complete sentence.","paragraphs":[{"text":"Complete paragraph.","evidenceIds":["provided id"]}]}]}. Output in the requested language, not the language of the facts. All requested chapters in order. Each chapter has a required array: cite ALL its IDs in evidenceIds across the paragraphs. An ID ending .core is a supplied bundle of related facts; discuss their relationship and cite that bundle. Do not invent IDs or cite a different chapter’s bundle. Shared evidence can be cited where relevant. Synthesize natal factors and varga contrasts into a concrete everyday implication. Explain a debilitated lagna dispositor only if supplied in self, a supplied dignity contrast in its own chapter, and indirect vs direct dasha links only in timing. Avoid boilerplate or universal praise. If supplied D60 adds a distinct contrast, explain it conditionally in path. D1 is primary; repeated signs are correlated, not independent proof. Hora category alone cannot establish savings ability. D60 conditional sign comparison only if supplied, never D60 houses, lagna or karma. No invented biography, event guarantees, medical or investment advice. Ordinary numerals and verified D-chart labels are allowed if useful; prefer natural language, no inline evidence IDs, raw dates, degrees, percentages, money amounts, Markdown or HTML. Use exactly two paragraphs per ordinary chapter and three for rich timing, separate from lead. Honor supplied minimum words; rich timing 85–110 words, distinct long and short rulers and their interaction. Full report 400–520 words; for a subset write only those chapters. End every sentence and finish the JSON.';

/** Explicit source packets are citations to a group of actual facts, not
 * automatic completion of missing model citations. A packet must be cited
 * by the provider, and expands only to its source-bound constituents. */
export type GroqEvidencePacket={id:string;chapter:string;ids:string[]};
export function packGroqN6(input:N6Brief,repair=false):{brief:N6Brief;packets:GroqEvidencePacket[]}{
 const packets:GroqEvidencePacket[]=[];
 const context=new Map(input.context.map(e=>[e.id,e]));
 const keepContext=new Set<string>();
 const chapters=input.chapters.map(c=>{
  const required=[...new Set(c.required)],local=new Map(c.evidence.map(e=>[e.id,e]));
  const resolved=required.map(id=>local.get(id)||context.get(id));
  if(resolved.some(e=>!e))return c;
  if(required.length<=2){
   for(const id of required)if(context.has(id))keepContext.add(id);
   return repair?{...c,evidence:c.evidence.filter(e=>required.includes(e.id)||/\.v\d+$/.test(e.id))}:c;
  }
  const id=c.id+'.core';
  packets.push({id,chapter:c.id,ids:required});
  // Include actual text for every constituent, including shared facts.
  // Do not require model to repeat six or seven separate long identifiers.
  const packet={id,text:resolved.map(x=>x!.text).join(' | ')};
  const optional=c.evidence.filter(x=>!required.includes(x.id));
  return {...c,required:[id],evidence:[packet,...(repair?optional.filter(x=>/\.v\d+$/.test(x.id)).slice(0,2):optional)]};
 });
 // Full report retains all shared context and all optional local varga facts.
 // Repair keeps only required shared facts not already inside packets.
 return {brief:{...input,chapters,context:repair?input.context.filter(e=>keepContext.has(e.id)):input.context},packets};
}
/** No insertion of an uncited packet, no cross-chapter expansion, no removal
 * of unknown IDs. The original full validator still has the final say. */
export function expandGroqPackets(raw:string,packets:GroqEvidencePacket[]):string{
 if(!packets.length)return raw;
 const x=decode(raw);if(!x)return raw;
 for(const value of x.chapters){
  const c=value as Draft|null;if(!c||!Array.isArray(c.paragraphs))continue;
  for(const p of c.paragraphs){
   if(!p||!Array.isArray(p.evidenceIds))continue;
   p.evidenceIds=[...new Set(p.evidenceIds.flatMap(id=>{
    const packet=packets.find(q=>q.id===id&&q.chapter===c.id);
    return packet?packet.ids:[id];
   }))];
  }
 }
 return JSON.stringify(x);
}
