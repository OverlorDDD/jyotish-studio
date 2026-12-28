/** Expert profile rules without framework or database. */
export type ExpertsMode='off'|'preview'|'live';
/** off: hidden. preview: administrators only. live: everyone. Anything else is off. */
export const expertsMode=(env:Record<string,string|undefined>):ExpertsMode=>env.EXPERTS_MODE==='live'||env.EXPERTS_MODE==='preview'?env.EXPERTS_MODE:'off';
// Tarot is deliberately absent: Ukrainian law forbids advertising divination services. Add it only after a legal opinion.
export const SPECIALTIES=['jyotish','western','relationships','career','timing','children'] as const;
export const LANGUAGES=['uk','en','pl','de','es','fr'] as const;
export const OFFER_KINDS=['question','natal','compatibility','year'] as const;
export type Offer={kind:(typeof OFFER_KINDS)[number];priceUah:number;priceUsd:number;days:number};
export type ProfileInput={nameUk:string;nameEn:string;bioUk:string;bioEn:string;practiceSince:number|null;specialties:string[];languages:string[];offers:Offer[]};
export class ExpertInputError extends Error{readonly code:string;constructor(code:string){super(code);this.code=code;}}
const fail=(code:string):never=>{throw new ExpertInputError(code);};
const CONTACT=/https?:|www\.|t\.me|@[\w.]{3,}|[\w.-]+@[\w-]+\.\w|(?:\+?\d[\s().-]*){9,}/i;
function text(value:unknown,max:number,code:string){
 const s=typeof value==='string'?value.replace(/\r\n?/g,'\n').replace(/[^\S\n]+/g,' ').replace(/\n{3,}/g,'\n\n').trim():'';
 if(s.length>max||/[<>\u0000-\u0009\u000b-\u001f]/.test(s))fail(code);
 // Clients order on the site, so payment protection and history stay with the order.
 if(CONTACT.test(s))fail('contacts');
 return s;
}
function choice(value:unknown,allowed:readonly string[],max:number,code:string){
 if(!Array.isArray(value)||value.length>max||value.some(x=>!allowed.includes(x)))return fail(code);
 return [...new Set(value as string[])];
}
export function parseProfile(raw:unknown,now=new Date()):ProfileInput{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return fail('invalid');
 const v=raw as Record<string,unknown>,year=v.practiceSince===null||v.practiceSince===''||v.practiceSince===undefined?null:Number(v.practiceSince);
 if(year!==null&&(!Number.isInteger(year)||year<1950||year>now.getUTCFullYear()))fail('practiceSince');
 const nameUk=text(v.nameUk,60,'name'),nameEn=text(v.nameEn,60,'name');if(nameUk.length<2)fail('name');
 if(!Array.isArray(v.offers)||v.offers.length>OFFER_KINDS.length)fail('offers');
 const offers=(v.offers as unknown[]).map(o=>{
  const x=(o&&typeof o==='object'?o:{}) as Record<string,unknown>,whole=(n:unknown,min:number,max:number)=>Number.isInteger(n)&&(n as number)>=min&&(n as number)<=max;
  if(!OFFER_KINDS.some(k=>k===x.kind)||!whole(x.priceUah,200,20000)||!whole(x.priceUsd,10,500)||!whole(x.days,1,14))fail('offers');
  return {kind:x.kind,priceUah:x.priceUah,priceUsd:x.priceUsd,days:x.days} as Offer;
 });
 if(new Set(offers.map(o=>o.kind)).size!==offers.length)fail('offers');
 return {nameUk,nameEn,bioUk:text(v.bioUk,1500,'bio'),bioEn:text(v.bioEn,1500,'bio'),practiceSince:year,
  specialties:choice(v.specialties,SPECIALTIES,SPECIALTIES.length,'specialties'),languages:choice(v.languages,LANGUAGES,LANGUAGES.length,'languages'),offers};
}
/** What is still missing before the profile can be sent for review. */
export function missingForReview(p:{bioUk:string;bioEn:string;specialties:string[];languages:string[];offers:unknown;hasPhoto:boolean;diplomas:number;academy:number}){
 return [Math.max(p.bioUk.length,p.bioEn.length)<80&&'bio',!p.specialties.length&&'specialties',!p.languages.length&&'languages',
  !(Array.isArray(p.offers)&&p.offers.length)&&'offers',!p.hasPhoto&&'photo',p.diplomas+p.academy<1&&'diploma'].filter((x):x is string=>Boolean(x));
}
const LETTERS:Record<string,string>={а:'a',б:'b',в:'v',г:'h',ґ:'g',д:'d',е:'e',є:'ie',ж:'zh',з:'z',и:'y',і:'i',ї:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ю:'iu',я:'ia',ь:'','’':'',"'":''};
export function slugify(name:string){
 const s=[...name.toLowerCase()].map(c=>LETTERS[c]??c).join('').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,50);
 return s.length>=2&&!['me','admin','menu'].includes(s)?s:'expert'+(s?'-'+s:'');
}
export const MAX_FILE_BASE64=1_400_000;
/** Decodes canonical base64 and trusts the file signature, never the declared type. */
export function decodeFile(data:unknown):{bytes:Buffer;kind:'pdf'|'image'}{
 if(typeof data!=='string'||data.length<16||data.length>MAX_FILE_BASE64||data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))return fail('file');
 const bytes=Buffer.from(data,'base64');if(bytes.toString('base64')!==data)return fail('file');
 return {bytes,kind:bytes.subarray(0,5).toString('latin1')==='%PDF-'?'pdf':'image'};
}
export function parseDiploma(raw:unknown,now=new Date()){
 const v=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>,title=text(v.title,120,'diploma'),school=text(v.school,120,'diploma'),year=Number(v.year);
 if(title.length<2||school.length<2||!Number.isInteger(year)||year<1950||year>now.getUTCFullYear())fail('diploma');
 return {title,school,year,...decodeFile(v.data)};
}
