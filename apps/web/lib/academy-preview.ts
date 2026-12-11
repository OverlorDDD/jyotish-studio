import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';

export const ACADEMY_LESSONS_EN = [
  {id:'your-first-birth-chart',title:'Your First Birth Chart',status:'review',file:'lesson-01.html',hash:'3879c9f7b7026fc92a8648cf06e5585d3363e03fa0ac53075b9547a92315f36b',speech:43},
  {id:'signs-and-grahas',title:'The Language of Jyotish: Signs and Grahas',status:'review',file:'lesson-02.html',hash:'0ff8ccf7af4a17c6ea59a34fa44647e8dea75d92d31f577aa81f080078a699e9',speech:38},
  {id:'lagna-and-houses',title:'Lagna and the Twelve Houses',status:'review',file:'lesson-03.html',hash:'c52eb73423eef1387d354ff0c058d0aaaec598e687b25f48ac23a046c6c6fe0b',speech:31},
  {id:'moon-and-nakshatras',title:'The Moon and Nakshatras',status:'review',file:'lesson-04.html',hash:'e5787b7f7c11b38a1088c0463d48d050abc6c94d414aa28fe5531661c7896aef',speech:32},
  {id:'first-chart-reading',title:'Reading Your First Chart',status:'review',file:'lesson-05.html',hash:'fd5b1b9961557de2d3ca7a3c3ee37c70ccf3a65a2910f5aa1bc45b90368b6ab4',speech:32},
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
 const editorial=file==='lesson-01.html'||file==='lesson-05.html';
 return file.replace('.html',progress?(editorial?'-progress-v2.html':'-progress-v1.html'):(editorial?'-editorial-v2.html':'.html'));
}
export function academyMediaUrl(file:string,progress=false){return ACADEMY_MEDIA_ORIGIN+'/beginner-i/en/'+academyMediaFilename(file,progress);}

export const ACADEMY_PREVIEW_SANDBOX='allow-scripts';
export const ACADEMY_NOTES_HASH='24488713f76b539a1eaa5efd1240bffdfe13607f67b43c70990a8ff68ef48697';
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
