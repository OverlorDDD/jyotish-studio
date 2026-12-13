import {createHash} from 'node:crypto';
import {readFile,realpath,stat} from 'node:fs/promises';
import {isAbsolute,join,resolve,sep} from 'node:path';
import {LEVEL_II,LEVEL_II_MEDIA,LEVEL_III,LEVEL_III_MEDIA,LEVEL_IV,LEVEL_IV_MEDIA,type AcademyCourse} from './academy-courses.ts';
import {readExamBank} from './academy-certification-policy.ts';
import {bridgeSource} from './academy-player-bridge.ts';

export const LEVEL_II_GUIDE_SHA256='efc9f47af6e0b178519bcd38b0118ed0b580fc74433dce02493b17f1b5fc8601';
export const PRIVATE_PLAYER_CSP="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data: blob:; style-src 'unsafe-inline' data:; img-src data: blob:; media-src data: blob:; font-src data:; frame-src data: blob:; worker-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; sandbox allow-scripts; frame-ancestors 'self'";
export const LEVEL_III_GUIDE_SHA256='4b3b8e2b39dceecb656bd3a8681fdc5cbccba526d8d41c9817cf3a2392e58952';
export const LEVEL_IV_GUIDE_SHA256='7efe04c8103005b457dbe360b7407f3d1794f06ec2fdfd12bfc077d46f58251a';
function profile(course:AcademyCourse){
 if(course.revision===LEVEL_II.revision)return {flag:'ACADEMY_LEVEL_II_ENABLED',dir:'ACADEMY_LEVEL_II_DIR',bank:'beginner-ii-exam-private.json',guide:'beginner-ii-reference-guide.pdf',guideHash:LEVEL_II_GUIDE_SHA256,media:LEVEL_II_MEDIA};
 if(course.revision===LEVEL_III.revision)return {flag:'ACADEMY_LEVEL_III_ENABLED',dir:'ACADEMY_LEVEL_III_DIR',bank:'practitioner-iii-exam-private.json',guide:'reference-guide.pdf',guideHash:LEVEL_III_GUIDE_SHA256,media:LEVEL_III_MEDIA};
 if(course.revision===LEVEL_IV.revision)return {flag:'ACADEMY_LEVEL_IV_ENABLED',dir:'ACADEMY_LEVEL_IV_DIR',bank:'timing-iv-exam-private.json',guide:'reference-guide.pdf',guideHash:LEVEL_IV_GUIDE_SHA256,media:LEVEL_IV_MEDIA};
 throw Error('COURSE_UNKNOWN');
}
export function privateCourseFlag(course:AcademyCourse,env:NodeJS.ProcessEnv=process.env){return env[profile(course).flag]==='1';}
export function levelIIFlag(env:NodeJS.ProcessEnv=process.env){return privateCourseFlag(LEVEL_II,env);}
async function directory(course:AcademyCourse,env:NodeJS.ProcessEnv){
 const dir=env[profile(course).dir];
 if(!dir||!isAbsolute(dir)||!privateCourseFlag(course,env))throw Error('PREVIEW_DISABLED');
 const root=await realpath(dir);
 if(env.NODE_ENV==='production'&&!root.startsWith('/srv/galaxiora-academy/private'+sep))throw Error('PRIVATE_ROOT_REQUIRED');
 return root;
}
async function privateFile(root:string,file:string,hash:string){
 const path=join(root,file);
 if(await realpath(path)!==resolve(path))throw Error('PRIVATE_FILE_SYMLINK');
 const info=await stat(path);if(!info.isFile()||info.size>20_000_000)throw Error('PRIVATE_FILE_INVALID');
 const bytes=await readFile(path);
 if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('PRIVATE_ASSET_INTEGRITY');
 return bytes;
}
type Action={type:string;text?:string;audioRef?:string};
type Scene={type:string;title:string;actions?:Action[];content?:{questions?:{type:string;points:number;answer:string[]}[]}};
type Manifest={stage:{language:string};scenes:Scene[]};
function inspect(html:string,speechCount:number){
 const m=/<script type="application\/json" id="openmaic-classroom">([\s\S]*?)<\/script>/.exec(html);
 const audio=/<script type="application\/json" id="openmaic-media">([\s\S]*?)<\/script>/.exec(html);
 if(!m||!audio||!html.includes('id="openmaic-player"')||!html.includes('data-scene-index')||!html.includes('quiz-score')||html.includes('galaxiora:academy-progress:v1')||!/<\/body>\s*<\/html>\s*$/i.test(html))throw Error('PLAYER_CONTRACT');
 const manifest=JSON.parse(m[1]) as Manifest,media=JSON.parse(audio[1]) as Record<string,{embedded?:string;mimeType?:string}>;
 const speech=manifest.scenes.flatMap(s=>(s.actions??[]).filter(a=>a.type==='speech'));
 const quiz=manifest.scenes[10]?.content?.questions;
 if(manifest.stage.language!=='en'||manifest.scenes.length!==11||!quiz||quiz.length!==10||quiz.some(q=>q.type!=='single'||q.points!==1||q.answer?.length!==1)||speech.length!==speechCount||new Set(speech.map(a=>a.audioRef)).size!==speechCount||speech.some(a=>!a.audioRef||!media[a.audioRef]?.embedded||media[a.audioRef]?.mimeType!=='audio/mpeg'||!html.includes('id="'+media[a.audioRef].embedded+'"')))throw Error('PLAYER_CONTRACT');
 return manifest.scenes.filter(s=>s.type==='slide').map(s=>({title:s.title,paragraphs:(s.actions??[]).filter(a=>a.type==='speech').map(a=>a.text??'')}));
}
export function privateMediaLesson(course:AcademyCourse,id:string){return profile(course).media.find(l=>l.id===id);}
export function levelIIMediaLesson(id:string){return privateMediaLesson(LEVEL_II,id);}
export async function readPrivateLesson(course:AcademyCourse,id:string,env:NodeJS.ProcessEnv=process.env){
 const lesson=privateMediaLesson(course,id);if(!lesson)throw Error('LESSON_UNKNOWN');
 const root=await directory(course,env),original=(await privateFile(root,lesson.file,lesson.hash)).toString('utf8'),transcript=inspect(original,lesson.speech);
 const html=original.replace(/<\/body>(\s*<\/html>\s*)$/i,(_match,end)=>'<script>'+bridgeSource(lesson.id,10)+'</script></body>'+end);
 return {html,transcript};
}
export function readLevelIILesson(id:string,env:NodeJS.ProcessEnv=process.env){return readPrivateLesson(LEVEL_II,id,env);}
export async function loadPrivateExam(course:AcademyCourse,env:NodeJS.ProcessEnv=process.env){return readExamBank(await privateFile(await directory(course,env),profile(course).bank,course.bankHash),course);}
export function loadLevelIIExam(env:NodeJS.ProcessEnv=process.env){return loadPrivateExam(LEVEL_II,env);}
export async function readPrivateGuide(course:AcademyCourse,env:NodeJS.ProcessEnv=process.env){
 const p=profile(course),bytes=await privateFile(await directory(course,env),p.guide,p.guideHash);
 if(bytes.subarray(0,5).toString()!=='%PDF-')throw Error('PRIVATE_GUIDE_INVALID');
 return bytes;
}
export function readLevelIIGuide(env:NodeJS.ProcessEnv=process.env){return readPrivateGuide(LEVEL_II,env);}
const readySignatures=new Map<string,string>();
export async function requirePrivateAssets(course:AcademyCourse,env:NodeJS.ProcessEnv=process.env){
 const root=await directory(course,env),p=profile(course),names=[...p.media.map(l=>l.file),p.bank,p.guide];
 const identities=await Promise.all(names.map(async file=>{const path=join(root,file);if(await realpath(path)!==resolve(path))throw Error('PRIVATE_FILE_SYMLINK');const s=await stat(path);if(!s.isFile())throw Error('PRIVATE_FILE_INVALID');return [s.dev,s.ino,s.size,s.mtimeMs,s.ctimeMs];}));
 const sig=JSON.stringify([root,identities]);if(sig===readySignatures.get(course.revision))return;
 await loadPrivateExam(course,env);await readPrivateGuide(course,env);
 for(const lesson of p.media)await readPrivateLesson(course,lesson.id,env);
 readySignatures.set(course.revision,sig);
}
export function requireLevelIIAssets(env:NodeJS.ProcessEnv=process.env){return requirePrivateAssets(LEVEL_II,env);}
