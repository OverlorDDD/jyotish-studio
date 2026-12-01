import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,join,relative} from 'node:path';
export const MODEL_VERSIONS={mediapipe:'0.1.1675465747',faceApi:'1.7.15'};
export function listModelFiles(root,dir=root){
 return readdirSync(dir,{withFileTypes:true}).flatMap(e=>{const p=join(dir,e.name);if(e.isSymbolicLink())throw Error('Unexpected symlink in models');return e.isDirectory()?listModelFiles(root,p):[relative(root,p).split('\\').join('/')];}).sort();
}
// Published @mediapipe/selfie_segmentation@0.1.1675465747 includes this empty Emscripten data stub.
// https://app.unpkg.com/@mediapipe/selfie_segmentation@0.1.1675465747
const EMPTY_PACKAGE_STUB='mediapipe/selfie_segmentation_solution_simd_wasm_bin.data';
export function fingerprint(root){
 return Object.fromEntries(listModelFiles(root).filter(p=>p!=='integrity.json').map(p=>{const data=readFileSync(join(root,p));if(!data.length&&p!==EMPTY_PACKAGE_STUB)throw Error('Empty model asset: '+p);return [p,{bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')}];}));
}
export function verifyModels(root=resolve('apps/web/public/aura/vendor')){
 const actual=fingerprint(root),manifest=JSON.parse(readFileSync(join(root,'integrity.json'),'utf8'));
 for(const [k,v] of Object.entries(MODEL_VERSIONS))if(manifest.versions?.[k]!==v)throw Error('Wrong model version '+k);
 if(JSON.stringify(actual)!==JSON.stringify(manifest.files))throw Error('Model inventory/hash mismatch');
 for(const key of ['mediapipe/selfie_segmentation.js','face/face-api.js','versions.json'])if(!actual[key])throw Error('Missing '+key);
 for(const name of ['tiny_face_detector','face_expression']){
  const key='face/model/'+name+'_model-weights_manifest.json';const groups=JSON.parse(readFileSync(join(root,key),'utf8'));
  if(!Array.isArray(groups)||!groups.length)throw Error('Invalid weight manifest: '+key);
  for(const group of groups){if(!Array.isArray(group.paths)||!group.paths.length)throw Error('Missing weight paths');for(const p of group.paths){if(!/^[a-zA-Z0-9_.-]+$/.test(p)||!actual['face/model/'+p])throw Error('Missing or invalid weight: '+p);}}
 }
 if(!Object.keys(actual).some(k=>k.startsWith('mediapipe/')&&k.endsWith('.wasm'))||!Object.keys(actual).some(k=>k.startsWith('mediapipe/')&&k.endsWith('.tflite')))throw Error('Missing segmentation runtime or model');
 return {files:Object.keys(actual).length,bytes:Object.values(actual).reduce((sum,v)=>sum+v.bytes,0),versions:manifest.versions};
}
if(process.argv[1]&&resolve(process.argv[1])===resolve('tools/gaura-verify-models.mjs'))console.log('GAURA_MODEL_INVENTORY_PASS',JSON.stringify(verifyModels()));
