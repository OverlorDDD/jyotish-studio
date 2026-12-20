/** A6 editorial domain/application policy — framework-free; no ORM or HTTP dependencies. */
export type EditorialKind='ACADEMY'|'YOGA';
export type EditorialStatus='DRAFT'|'IN_REVIEW'|'APPROVED'|'PUBLISHED'|'ARCHIVED';
export type EditorialRole='MEMBER'|'EXPERT'|'SUPPORT'|'ADMIN';
export type EditorialAction='submit'|'approve'|'reject'|'publish'|'publish-direct'|'archive'|'reopen';
export type Both={uk:string;en:string};
export type EditorialCover={id:string;alt:Both;credit?:string};
export type EditorialDocument={
 title:Both;summary:Both;body:Both;
 safety?:Both;cover?:EditorialCover;
 quiz?:{question:Both;choices:[Both,Both,Both];correct:0|1|2;explanation:Both};
};
export type EditorialShape={kind:EditorialKind;slug:string;topic:string;document:EditorialDocument};
export class EditorialError extends Error{
 readonly code:'validation'|'permission'|'conflict'|'missing';
 constructor(code:'validation'|'permission'|'conflict'|'missing',message:string){super(message);this.code=code;this.name='EditorialError';}
}
export const EDITORIAL_KIND=['ACADEMY','YOGA'] as const;
export const EDITORIAL_TOPICS:{[key in EditorialKind]:readonly string[]}={
 ACADEMY:['jyotish','western','panchanga','tarot','astronomy','practice'],YOGA:['breathing','mobility','meditation']
};
export const EDITORIAL_TRANSITIONS:Record<EditorialAction,{from:readonly EditorialStatus[];to:EditorialStatus;admin:boolean}>={
 submit:{from:['DRAFT'],to:'IN_REVIEW',admin:false},
 approve:{from:['IN_REVIEW'],to:'APPROVED',admin:true},
 reject:{from:['IN_REVIEW','APPROVED'],to:'DRAFT',admin:true},
 publish:{from:['APPROVED'],to:'PUBLISHED',admin:true},
 'publish-direct':{from:['DRAFT','IN_REVIEW'],to:'PUBLISHED',admin:true},
 archive:{from:['PUBLISHED'],to:'ARCHIVED',admin:true},
 reopen:{from:['ARCHIVED'],to:'DRAFT',admin:true}
};
function fail(reason:string):never{throw new EditorialError('validation',reason);}
function required(value:unknown,label:string,min:number,max:number){
 if(typeof value!=='string'||value.trim().length<min||value.length>max)fail(label+' must contain '+min+'–'+max+' characters');
 if(/\u0000|\u000b|\u000c/.test(value))fail(label+' contains invalid control characters');
 return value.trim();
}
function both(input:unknown,label:string,min:number,max:number):Both{
 if(!input||typeof input!=='object'||Array.isArray(input))fail(label+' must contain uk and en');
 const src=input as Record<string,unknown>;
 if(Object.keys(src).some(key=>!['uk','en'].includes(key)))fail(label+' has unknown language');
 return {uk:required(src.uk,label+'.uk',min,max),en:required(src.en,label+'.en',min,max)};
}
export const EDITORIAL_RESERVED_SLUGS:Record<EditorialKind,readonly string[]>={
 ACADEMY:["astrology-aspect-orbs", "astrology-aspects-angles-guide", "divisional-charts", "eclipse-visibility-your-city", "glossary", "how-to-read-vedic-d1-chart", "lunar-nodes-astronomy-rahu-ketu", "mindful-practice", "moon-phases-and-lunar-calendar", "nakshatra-today-location-guide", "nakshatras", "panchanga-five-limbs-explained", "panchanga-sunrise-day-rule", "panchanga-time-by-city", "rahu-kalam-calculation", "sidereal-and-tropical", "sun-moon-rising-signs-compared", "tarot-questions", "tarot-reversals", "three-card-tarot-spread-examples", "topic", "twelve-vedic-astrology-houses", "vedic-ascendant-birth-time", "vimshottari-dasha-start-calculation", "vimshottari-life-cycle", "what-is-tithi-lunar-day", "yoga-roots-and-safety", "zodiac-signs-vs-constellations"],
 YOGA:["gentle-breath","desk-mobility","five-senses","evening-unwind"]
};
export function validateEditorial(kind:unknown,slug:unknown,topic:unknown,input:unknown):EditorialShape{
 if(kind!=='ACADEMY'&&kind!=='YOGA')fail('Invalid content kind');
 if(typeof slug!=='string'||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>80)
  fail('Slug must contain lowercase ASCII words separated by hyphens (up to 80 characters)');
 if(EDITORIAL_RESERVED_SLUGS[kind].includes(slug))fail('This slug belongs to the protected content library');
 if(typeof topic!=='string'||!EDITORIAL_TOPICS[kind].includes(topic))fail('Topic not allowed for content kind');
 if(!input||typeof input!=='object'||Array.isArray(input))fail('Invalid editorial document');
 const doc=input as Record<string,unknown>;
 const allowed=kind==='ACADEMY'?['title','summary','body','quiz','cover']:['title','summary','body','safety','cover'];
 if(Object.keys(doc).some(k=>!allowed.includes(k)))fail('Unexpected editorial field');
 // Intentionally avoid artificial minimum prose lengths. Large editorial text is bounded for API/DB safety.
 const title=both(doc.title,'title',1,300),summary=both(doc.summary,'summary',1,4000);
 const body=both(doc.body,'body',1,120000);
 let cover:EditorialCover|undefined;
 if(doc.cover!==undefined){
  if(!doc.cover||typeof doc.cover!=='object'||Array.isArray(doc.cover))fail('Invalid cover');
  const c=doc.cover as Record<string,unknown>;
  if(Object.keys(c).some(k=>!['id','alt','credit'].includes(k))||typeof c.id!=='string'||! /^[a-f0-9]{64}$/.test(c.id))fail('Invalid cover identifier');
  cover={id:c.id,alt:both(c.alt,'cover.alt',1,300),...(c.credit!==undefined?{credit:required(c.credit,'cover.credit',1,500)}:{})};
 }
 const base={title,summary,body,...(cover?{cover}:{})};
 if(kind==='ACADEMY'){
  const q=doc.quiz;
  if(q===undefined)return {kind,slug,topic,document:base};
  if(!q||typeof q!=='object'||Array.isArray(q))fail('Invalid quiz');
  const quiz=q as Record<string,unknown>;
  if(Object.keys(quiz).some(k=>!['question','choices','correct','explanation'].includes(k)))fail('Unexpected quiz field');
  if(!Array.isArray(quiz.choices)||quiz.choices.length!==3)fail('Exactly three quiz choices required');
  if(![0,1,2].includes(quiz.correct as number))fail('Quiz correct answer must be 0, 1 or 2');
  return {kind,slug,topic,document:{...base,quiz:{
   question:both(quiz.question,'quiz.question',1,4000),
   choices:quiz.choices.map((c,i)=>both(c,'quiz.choice'+(i+1),1,4000)) as [Both,Both,Both],
   correct:quiz.correct as 0|1|2,
   explanation:both(quiz.explanation,'quiz.explanation',1,12000)
  }}};
 }
 // A safety sidebar is optional. Authors may put any relevant caution directly in the article.
 // Previously saved Yoga entries with a safety field remain valid and keep their content.
 const safety=doc.safety===undefined?undefined:both(doc.safety,'safety',1,4000);
 return {kind,slug,topic,document:{...base,...(safety?{safety}:{})}};
}
export function canWrite(role:EditorialRole){return role==='ADMIN'||role==='SUPPORT';}
export function transitionPolicy(action:EditorialAction,status:EditorialStatus,role:EditorialRole){
 const rule=EDITORIAL_TRANSITIONS[action];
 if(!rule)throw new EditorialError('validation','Unknown editorial action');
 if(!canWrite(role)||rule.admin&&role!=='ADMIN')throw new EditorialError('permission','Insufficient editorial permission');
 if(!rule.from.includes(status))throw new EditorialError('conflict','Cannot '+action+' while status is '+status);
 return rule.to;
}
export function mayEdit(role:EditorialRole,status:EditorialStatus){
 if(!canWrite(role))throw new EditorialError('permission','Editor role required');
 if(status!=='DRAFT'&&!(role==='ADMIN'&&status==='PUBLISHED'))throw new EditorialError('conflict','Only drafts or ADMIN live revisions may be edited');
}
