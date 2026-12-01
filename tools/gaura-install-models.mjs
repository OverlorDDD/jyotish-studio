// Run from repository root before browser testing. No lifecycle scripts or production secrets.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,cpSync,rmSync,readdirSync,existsSync,writeFileSync,renameSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {fingerprint,verifyModels,MODEL_VERSIONS} from './gaura-verify-models.mjs';
const tmp=mkdtempSync(join(tmpdir(),'gaura-models-'));
const destination=resolve('apps/web/public/aura/vendor');
mkdirSync(dirname(destination),{recursive:true});
const out=mkdtempSync(join(dirname(destination),'.vendor-build-'));
const npm=process.platform==='win32'?'npm.cmd':'npm';
try{
 writeFileSync(join(tmp,'package.json'),JSON.stringify({name:'gaura-model-install',version:'1.0.0',private:true}));
 execFileSync(npm,['install','--prefix',tmp,'--ignore-scripts','--save-exact','--no-audit','--no-fund','@mediapipe/selfie_segmentation@0.1.1675465747','@vladmandic/face-api@1.7.15'],{stdio:'inherit',shell:process.platform==='win32'});
 const media=join(tmp,'node_modules/@mediapipe/selfie_segmentation'),face=join(tmp,'node_modules/@vladmandic/face-api');
 const target=join(out,'mediapipe'),models=join(out,'face/model');mkdirSync(target,{recursive:true});mkdirSync(models,{recursive:true});
 for(const file of readdirSync(media))if(/\.(js|wasm|data|tflite|binarypb|json)$/.test(file)&&file!=='package.json')cpSync(join(media,file),join(target,file));
 cpSync(join(face,'dist/face-api.js'),join(out,'face/face-api.js'));
 for(const file of readdirSync(join(face,'model')))if(/^(tiny_face_detector|face_expression)/.test(file))cpSync(join(face,'model',file),join(models,file));
 for(const [src,dest] of [[media,target],[face,join(out,'face')]])for(const name of ['LICENSE','LICENSE.md','NOTICE'])if(existsSync(join(src,name)))cpSync(join(src,name),join(dest,name));
 for(const name of ['tiny_face_detector_model-weights_manifest.json','face_expression_model-weights_manifest.json'])if(!existsSync(join(models,name)))throw Error('Missing '+name);
 const lock=JSON.parse(readFileSync(join(tmp,'package-lock.json'),'utf8'));
 const packages=['@mediapipe/selfie_segmentation','@vladmandic/face-api'].map(name=>{const pkg=JSON.parse(readFileSync(join(tmp,'node_modules',name,'package.json'),'utf8'));const entry=lock.packages['node_modules/'+name];if(!entry?.integrity||entry.version!==pkg.version)throw Error('Missing package integrity: '+name);return {name,version:pkg.version,license:pkg.license,integrity:entry.integrity};});
 writeFileSync(join(out,'versions.json'),JSON.stringify(MODEL_VERSIONS));
 writeFileSync(join(out,'package-provenance.json'),JSON.stringify(packages,null,2));
 writeFileSync(join(out,'integrity.json'),JSON.stringify({versions:MODEL_VERSIONS,files:fingerprint(out)},null,2));
 const verified=verifyModels(out);
 const backup=destination+'.previous';if(existsSync(backup))throw Error('Previous model backup exists; inspect before replacing');
 if(existsSync(destination))renameSync(destination,backup);
 try{renameSync(out,destination);}catch(err){if(existsSync(backup))renameSync(backup,destination);throw err;}
 rmSync(backup,{recursive:true,force:true});
 console.log('GAURA_MODEL_FILES_PREPARED',JSON.stringify(verified));
}finally{rmSync(tmp,{recursive:true,force:true});rmSync(out,{recursive:true,force:true});}
