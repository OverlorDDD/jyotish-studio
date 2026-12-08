// Derive versioned public media from the reviewed private bytes; never modify the originals.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ACADEMY_LESSONS_EN} from '../apps/web/lib/academy-preview.ts';
import {PRACTICE_TOTALS} from '../apps/web/lib/academy-learning.ts';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function bridgeSource(lesson,total){
 return `(()=>{'use strict';const lesson=${JSON.stringify(lesson)},total=${total};
 if(window.parent===window)return;
 const root=document.getElementById('openmaic-player');if(!root)return;
 let lastScene=0,lastScore='',scheduled=false;
 const send=(scene,practice)=>{const message={type:'galaxiora:academy-progress:v1',lesson,scene,...(practice?{practice}:{})};
 for(const origin of ['https://galaxiora.com','https://www.galaxiora.com'])window.parent.postMessage(message,origin);};
 function scan(){scheduled=false;const element=root.querySelector('[data-testid="scene"]');if(!element)return;
 const scene=Number(element.getAttribute('data-scene-index'))+1;if(!Number.isInteger(scene)||scene<1||scene>11)return;
 const score=scene===11&&root.querySelector('[data-testid="quiz-score"]');
 const match=score&&/(\\d+)\\s*\\/\\s*(\\d+)\\s*$/.exec(score.textContent||'');
 const correct=match?Number(match[1]):-1,valid=!!match&&Number(match[2])===total&&correct>=0&&correct<=total;
 const key=valid?correct+'/'+total:'';
 if(scene!==lastScene||key!==lastScore){lastScene=scene;lastScore=key;send(scene,valid?{correct,total}:undefined);}
 }
 const schedule=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(scan);}};
 new MutationObserver(schedule).observe(root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-scene-index']});
 schedule();window.addEventListener('pageshow',schedule);
 })();`;
}
export function deriveMedia(original,lesson,i){
 if(sha(original)!==lesson.hash)throw Error('REVIEWED_MEDIA_HASH_MISMATCH '+lesson.file);
 const html=original.toString('utf8');
 if(!html.includes('id="openmaic-player"')||!html.includes('data-scene-index')||!html.includes('quiz-score')||html.includes('galaxiora:academy-progress:v1')||!/<\/body>\s*<\/html>\s*$/i.test(html))throw Error('PLAYER_CONTRACT_MISMATCH '+lesson.file);
 const manifest=JSON.parse(/<script type="application\/json" id="openmaic-classroom">([\s\S]*?)<\/script>/.exec(html)?.[1]||'null');
 const questions=manifest?.scenes?.[10]?.content?.questions;
 if(manifest?.scenes?.length!==11||!Array.isArray(questions)||questions.length!==PRACTICE_TOTALS[i]||questions.some(q=>q.type!=='single'||q.points!==1||q.answer?.length!==1))throw Error('PRACTICE_CONTRACT_MISMATCH '+lesson.file);
 return Buffer.from(html.replace(/<\/body>(\s*<\/html>\s*)$/i,'<script>'+bridgeSource(lesson.id,PRACTICE_TOTALS[i])+'</script></body>$1'),'utf8');
}
async function main(){
 const [input,output]=process.argv.slice(2);if(!input||!output||resolve(input)===resolve(output))throw Error('Usage: node --experimental-strip-types tools/academy-progress-media.mjs PRIVATE_SOURCE NEW_OUTPUT');
 const prepared=await Promise.all(ACADEMY_LESSONS_EN.map(async (lesson,i)=>{const original=await readFile(join(input,lesson.file));const data=deriveMedia(original,lesson,i);return {file:lesson.file.replace('.html','-progress-v1.html'),data};}));
 await mkdir(output,{recursive:true});for(const {file,data} of prepared){await writeFile(join(output,file),data,{flag:'wx'});console.log(sha(data)+'  '+file);}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
