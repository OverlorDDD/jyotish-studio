import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';

export const ACADEMY_LESSONS_EN = [
  {id:'your-first-birth-chart',title:'Your First Birth Chart',status:'review',file:'lesson-01.html',hash:'93c477468fb0558a19c0567f504b20208c21c98f5bf21012aac0224648c0321a',speech:43},
  {id:'signs-and-grahas',title:'The Language of Jyotish: Signs and Grahas',status:'review',file:'lesson-02.html',hash:'eceee3f259cbbe1788a950b71725a90994a273b815d0b8bd8f652afdd58e8736',speech:38},
  {id:'lagna-and-houses',title:'Lagna and the Twelve Houses',status:'review',file:'lesson-03.html',hash:'d221ce6dc05586c031f112050a9925c6007e0df7c69c4ded46dc2ca0f4a4df37',speech:31},
  {id:'moon-and-nakshatras',title:'The Moon and Nakshatras',status:'review',file:'lesson-04.html',hash:'d90273c11b2fa0be333fc0eb23bda5be0a7c92b6822be1b10bfc3e23c98bf8a4',speech:32},
  {id:'first-chart-reading',title:'Reading Your First Chart',status:'review',file:'lesson-05.html',hash:'e33aa1d5c37fe7fab188282b4f75b70bce40a3cc644ba72c5cae60830d82d127',speech:32},
] as const;

export const ACADEMY_MEDIA_ORIGIN='https://academy-media.galaxiora.com';
export const ACADEMY_LANGUAGES=[{id:'en',label:'English',available:true},{id:'uk',label:'Українська',available:false},{id:'es',label:'Español',available:false}] as const;
export function academyCourseLanguage(value:unknown):'en'|null{return value==='en'?'en':null;}
export function academyLessonHref(locale:'uk'|'en',id:string){return '/'+locale+'/academy?language=en&lesson='+encodeURIComponent(id);}
export function academyProductionEnabled(env:NodeJS.ProcessEnv=process.env){
 return env.NODE_ENV==='production'&&env.ACADEMY_PUBLIC_ENABLED==='1'&&env.NEXT_PUBLIC_ACADEMY_CATALOG_ENABLED==='1'&&env.ACADEMY_MEDIA_ORIGIN===ACADEMY_MEDIA_ORIGIN&&typeof env.ACADEMY_PREVIEW_DIR==='string'&&isAbsolute(env.ACADEMY_PREVIEW_DIR);
}
// Only edited lessons change URLs. Keep old public media available for rollback and cached pages.
export function academyMediaFilename(file:string,progress=false){
 if(!ACADEMY_LESSONS_EN.some(l=>l.file===file))throw new Error('ACADEMY_UNKNOWN_LESSON');
 return file.replace('.html',progress?'-progress-v3.html':'-editorial-v3.html');
}
export function academyMediaUrl(file:string,progress=false){return ACADEMY_MEDIA_ORIGIN+'/beginner-i/en/'+academyMediaFilename(file,progress);}

export const ACADEMY_PREVIEW_SANDBOX='allow-scripts';
export const ACADEMY_NOTES_HASH='d1bd2e697b938d19fbabe9e917128c4fed629cebf0a9a9e84ae9212963191f06';
export function academyPreviewEnabled(env:NodeJS.ProcessEnv=process.env){
  return (env.NODE_ENV==='development' && env.ACADEMY_PREVIEW_ENABLED==='1')||academyProductionEnabled(env);
}
export function checkedBytes(bytes:Buffer,expected:string){
  if(createHash('sha256').update(bytes).digest('hex')!==expected)throw new Error('ACADEMY_ARTIFACT_HASH_MISMATCH');
  return bytes;
}
async function readAsset(name:string,hash:string){
  if(!academyPreviewEnabled())throw new Error('ACADEMY_PREVIEW_DISABLED');
  const dir=process.env.ACADEMY_PREVIEW_DIR;
  if(!dir||!isAbsolute(dir))throw new Error('ACADEMY_PREVIEW_DIR_REQUIRED');
  return checkedBytes(await readFile(join(dir,name)),hash);
}
type Speech={type:string;text?:string;audioRef?:string};
type Scene={title:string;type:string;actions?:Speech[]};
type Manifest={stage:{language:string};scenes:Scene[]};
export function extractPreview(html:string,expectedSpeech=43){
  const manifestMatch=html.match(/<script type="application\/json" id="openmaic-classroom">([\s\S]*?)<\/script>/);
  const mediaMatch=html.match(/<script type="application\/json" id="openmaic-media">([\s\S]*?)<\/script>/);
  if(!manifestMatch||!mediaMatch)throw new Error('ACADEMY_INVALID_EXPORT');
  const manifest=JSON.parse(manifestMatch[1]) as Manifest;
  const media=JSON.parse(mediaMatch[1]) as Record<string,{embedded?:string;mimeType?:string}>;
  if(manifest.stage.language!=='en'||manifest.scenes.length!==11)throw new Error('ACADEMY_UNEXPECTED_LESSON');
  const speech=manifest.scenes.flatMap(s=>(s.actions??[]).filter(a=>a.type==='speech'));
  const voiced=speech.filter(a=>a.audioRef&&media[a.audioRef]?.embedded&&media[a.audioRef]?.mimeType==='audio/mpeg'&&html.includes('id="'+media[a.audioRef].embedded+'"')).length;
  if(speech.length!==expectedSpeech||voiced!==expectedSpeech||new Set(speech.map(a=>a.audioRef)).size!==expectedSpeech)throw new Error('ACADEMY_UNEXPECTED_REVISION');
  return {speechCount:speech.length,voiced,transcript:manifest.scenes.filter(s=>s.type==='slide').map(s=>({title:s.title,paragraphs:(s.actions??[]).filter(a=>a.type==='speech').map(a=>a.text??'')}))};
}
export async function readAcademyPreview(id:string=ACADEMY_LESSONS_EN[0].id){
  const lesson=ACADEMY_LESSONS_EN.find(x=>x.id===id);
  if(!lesson)throw new Error('ACADEMY_UNKNOWN_LESSON');
  const html=(await readAsset(lesson.file,lesson.hash)).toString('utf8');
  return {html,...extractPreview(html,lesson.speech)};
}
export async function readAcademyNotes(){
  return readAsset('beginner-i-reference-guide.pdf',ACADEMY_NOTES_HASH);
}
