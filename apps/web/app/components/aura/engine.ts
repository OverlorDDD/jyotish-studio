import type {Frame,AuraColor} from '../../../lib/aura/core';
type SegResult={image:CanvasImageSource;segmentationMask:CanvasImageSource};
type Segmenter={setOptions(o:{modelSelection:number}):void;onResults(fn:(r:SegResult)=>void):void;initialize():Promise<void>;send(o:{image:HTMLVideoElement}):Promise<void>;close():Promise<void>};
type Face={nets:{tinyFaceDetector:{loadFromUri(s:string):Promise<void>};faceExpressionNet:{loadFromUri(s:string):Promise<void>}};TinyFaceDetectorOptions:new()=>unknown;detectSingleFace(v:HTMLVideoElement,o:unknown):{withFaceExpressions():Promise<{expressions:Frame}|undefined>}};
type Globals=Window&{SelfieSegmentation?:new(o:{locateFile:(s:string)=>string})=>Segmenter;faceapi?:Face};
const ROOT='/aura/vendor';
const scripts=new Map<string,Promise<void>>();
function load(src:string){const old=scripts.get(src);if(old)return old;const p=new Promise<void>((ok,no)=>{const el=document.createElement('script');el.src=src;const timer=setTimeout(()=>{el.remove();no(Error('Model script timeout'));},20000);el.onload=()=>{clearTimeout(timer);ok();};el.onerror=()=>{clearTimeout(timer);el.remove();no(Error('Model files missing'));};document.head.appendChild(el);});scripts.set(src,p);void p.catch(()=>scripts.delete(src));return p;}
let faceReady:Promise<Face>|undefined;
export function preloadEngines(){
 if(!faceReady){
  const work=Promise.all([load(ROOT+'/mediapipe/selfie_segmentation.js'),load(ROOT+'/face/face-api.js')]).then(async()=>{
   const g=window as Globals;if(!g.SelfieSegmentation||!g.faceapi)throw Error('Model initialization failed');
   const face=g.faceapi;await Promise.all([face.nets.tinyFaceDetector.loadFromUri(ROOT+'/face/model'),face.nets.faceExpressionNet.loadFromUri(ROOT+'/face/model')]);return face;
  });
  faceReady=work;void work.catch(()=>{if(faceReady===work)faceReady=undefined;});
 }
 return faceReady;
}
export async function loadEngines(){
 const facePromise=preloadEngines();
 const segPromise=load(ROOT+'/mediapipe/selfie_segmentation.js').then(async()=>{
  const g=window as Globals;if(!g.SelfieSegmentation)throw Error('Segmentation unavailable');
  const seg=new g.SelfieSegmentation({locateFile:s=>ROOT+'/mediapipe/'+s});seg.setOptions({modelSelection:1});
  try{await seg.initialize();return seg;}catch(e){void seg.close().catch(()=>{});throw e;}
 });
 const [face,seg]=await Promise.allSettled([facePromise,segPromise]);
 if(face.status!=='fulfilled'||seg.status!=='fulfilled'){if(seg.status==='fulfilled')void seg.value.close().catch(()=>{});throw Error('Model initialization failed');}
 return {face:face.value,seg:seg.value};
}
export function createRenderer(output:HTMLCanvasElement){
 const make=()=>{const c=document.createElement('canvas');c.width=output.width;c.height=output.height;return c;};
 const mask=make(),person=make(),halo=make();const m=mask.getContext('2d')!,p=person.getContext('2d')!,h=halo.getContext('2d')!,o=output.getContext('2d')!;
 const w=output.width,ht=output.height;let ready=false;
 for(const ctx of [m,p,h]){ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';}
 return {
  update(r:SegResult){m.clearRect(0,0,w,ht);m.filter='blur(2px)';m.drawImage(r.segmentationMask,0,0,w,ht);m.filter='none';p.clearRect(0,0,w,ht);p.drawImage(r.segmentationMask,0,0,w,ht);p.globalCompositeOperation='source-in';p.drawImage(r.image,0,0,w,ht);p.globalCompositeOperation='source-over';ready=true;},
  draw(color:AuraColor){o.fillStyle='#000000';o.fillRect(0,0,w,ht);if(!ready)return;h.clearRect(0,0,w,ht);const radius=34;for(let k=0;k<24;k++){const a=k*Math.PI/12;h.drawImage(mask,Math.cos(a)*radius,Math.sin(a)*radius);}h.globalCompositeOperation='source-in';h.fillStyle=color;h.fillRect(0,0,w,ht);h.globalCompositeOperation='source-over';o.save();o.globalCompositeOperation='screen';for(const [blur,alpha] of [[34,.6],[16,.85],[6,.95]]){o.filter='blur('+blur+'px)';o.globalAlpha=alpha;o.drawImage(halo,0,0);}o.restore();o.drawImage(person,0,0);},
  clear(){for(const c of [mask,person,halo])c.getContext('2d')?.clearRect(0,0,w,ht);ready=false;},
  get ready(){return ready;}
 };
}

type PreparedEngines=Awaited<ReturnType<typeof loadEngines>>;
let warm:Promise<PreparedEngines>|undefined;
export function prepareEngines(){
 if(!warm){const pending=loadEngines();warm=pending;void pending.catch(()=>{if(warm===pending)warm=undefined;});}
 return warm;
}
export function claimEngines(){const pending=prepareEngines();warm=undefined;return pending;}
export function disposePreparedEngines(){const pending=warm;warm=undefined;if(pending)void pending.then(e=>e.seg.close()).catch(()=>{});}
