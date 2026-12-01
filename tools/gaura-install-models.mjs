// Run from repository root before browser testing. No lifecycle scripts or production secrets.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,cpSync,rmSync,readdirSync,existsSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const tmp=mkdtempSync(join(tmpdir(),'gaura-models-'));
const out=resolve('apps/web/public/aura/vendor');
const npm=process.platform==='win32'?'npm.cmd':'npm';
try{
 execFileSync(npm,['install','--prefix',tmp,'--ignore-scripts','--no-save','--no-audit','--no-fund','@mediapipe/selfie_segmentation@0.1.1675465747','@vladmandic/face-api@1.7.15'],{stdio:'inherit',shell:process.platform==='win32'});
 const media=join(tmp,'node_modules/@mediapipe/selfie_segmentation'),face=join(tmp,'node_modules/@vladmandic/face-api');
 const target=join(out,'mediapipe'),models=join(out,'face/model');mkdirSync(target,{recursive:true});mkdirSync(models,{recursive:true});
 for(const file of readdirSync(media))if(/\.(js|wasm|data|tflite|binarypb|json)$/.test(file)&&file!=='package.json')cpSync(join(media,file),join(target,file));
 cpSync(join(face,'dist/face-api.js'),join(out,'face/face-api.js'));
 for(const file of readdirSync(join(face,'model')))if(/^(tiny_face_detector|face_expression)/.test(file))cpSync(join(face,'model',file),join(models,file));
 for(const [src,dest] of [[media,target],[face,join(out,'face')]])for(const name of ['LICENSE','LICENSE.md','NOTICE'])if(existsSync(join(src,name)))cpSync(join(src,name),join(dest,name));
 for(const name of ['tiny_face_detector_model-weights_manifest.json','face_expression_model-weights_manifest.json'])if(!existsSync(join(models,name)))throw Error('Missing '+name);
 writeFileSync(join(out,'versions.json'),JSON.stringify({mediapipe:'0.1.1675465747',faceApi:'1.7.15'}));
 console.log('GAURA_MODEL_FILES_PREPARED (license and model integrity review still required)');
}finally{rmSync(tmp,{recursive:true,force:true});}
