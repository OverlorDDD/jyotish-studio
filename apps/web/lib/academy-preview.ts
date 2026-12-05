import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';

export const ACADEMY_LESSONS_EN = [
  {id:'your-first-birth-chart',title:'Your First Birth Chart',status:'review'},
  {id:'signs-and-grahas',title:'The Language of Jyotish: Signs and Grahas',status:'planned'},
  {id:'lagna-and-houses',title:'Lagna and the Twelve Houses',status:'planned'},
  {id:'moon-and-nakshatras',title:'The Moon and Nakshatras',status:'planned'},
  {id:'first-chart-reading',title:'Reading Your First Chart',status:'planned'},
] as const;

export const ACADEMY_PREVIEW_SANDBOX='allow-scripts';
export const ACADEMY_PREVIEW_HASH='bf5ed3feb29b79271bb5c6e8ed2455056a51dea7e0abcdfe59d07abd2ad5dccb';
export const ACADEMY_NOTES_HASH='7a154ca429eee3245cf5370f7f6080597b1be8d5f4eb5d063c3fa60d01451240';
export function academyPreviewEnabled(env:NodeJS.ProcessEnv=process.env){
  return env.NODE_ENV==='development' && env.ACADEMY_PREVIEW_ENABLED==='1';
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
export function extractPreview(html:string){
  const manifestMatch=html.match(/<script type="application\/json" id="openmaic-classroom">([\s\S]*?)<\/script>/);
  const mediaMatch=html.match(/<script type="application\/json" id="openmaic-media">([\s\S]*?)<\/script>/);
  if(!manifestMatch||!mediaMatch)throw new Error('ACADEMY_INVALID_EXPORT');
  const manifest=JSON.parse(manifestMatch[1]) as Manifest;
  const media=JSON.parse(mediaMatch[1]) as Record<string,{embedded?:string;mimeType?:string}>;
  if(manifest.stage.language!=='en'||manifest.scenes.length!==11)throw new Error('ACADEMY_UNEXPECTED_LESSON');
  const speech=manifest.scenes.flatMap(s=>(s.actions??[]).filter(a=>a.type==='speech'));
  const voiced=speech.filter(a=>a.audioRef&&media[a.audioRef]?.embedded&&media[a.audioRef]?.mimeType==='audio/mpeg'&&html.includes('id="'+media[a.audioRef].embedded+'"')).length;
  if(speech.length!==28||voiced!==28||new Set(speech.map(a=>a.audioRef)).size!==28)throw new Error('ACADEMY_UNEXPECTED_REVISION');
  return {speechCount:speech.length,voiced,transcript:manifest.scenes.filter(s=>s.type==='slide').map(s=>({title:s.title,paragraphs:(s.actions??[]).filter(a=>a.type==='speech').map(a=>a.text??'')}))};
}
export async function readAcademyPreview(){
  const html=(await readAsset('lesson-01.html',ACADEMY_PREVIEW_HASH)).toString('utf8');
  return {html,...extractPreview(html)};
}
export async function readAcademyNotes(){
  return readAsset('lesson-01-notes.pdf',ACADEMY_NOTES_HASH);
}
