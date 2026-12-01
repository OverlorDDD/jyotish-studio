// Source-compatible port of frontend/app.js:149–168, 571–674.
// Retains original interval, ordered palette and 12s breathing schedule.
// Deliberate deviations: no overlapping inferences or late writes; fallback handled by the session resolver.
import {selectObservedAura,type AuraColor,type Frame} from '../../../lib/aura/core';
import type {loadEngines,createRenderer} from './engine';
type Engines=Awaited<ReturnType<typeof loadEngines>>;
type Renderer=ReturnType<typeof createRenderer>;
const palette=['#a855f7','#34d399','#fef08a','#3b82f6','#ec4899','#ef4444','#451a03'] as const;
export function beginOriginalScan({video,engines,renderer,onFrame,onProgress,onFinish,onSegIdle}:{video:HTMLVideoElement;engines:Engines;renderer:Renderer;onFrame:()=>void;onProgress:(seconds:number)=>void;onFinish:(result:ReturnType<typeof selectObservedAura>,frames:number,ms:number)=>void;onSegIdle:()=>void}){
 const {face,seg}=engines;const frames:Frame[]=[];
 let running=true,busy=false,processing=false,raf=0,idx=0;
 let color:AuraColor='#34d399';const started=performance.now();
 let interval:ReturnType<typeof setInterval>,finish:ReturnType<typeof setTimeout>,progress:ReturnType<typeof setInterval>;
 const stop=()=>{if(!running)return;running=false;clearInterval(interval);clearInterval(progress);clearTimeout(finish);cancelAnimationFrame(raf);if(!processing)onSegIdle();};
 seg.onResults(r=>{if(running){renderer.update(r);renderer.draw(color);onFrame();}});
 async function processFrame(){
  if(!running)return;
  if(!processing&&video.readyState>=2){
   processing=true;
   try{await seg.send({image:video});}catch{}finally{processing=false;if(!running)onSegIdle();}
  }
  if(running)raf=requestAnimationFrame(()=>{void processFrame();});
 }
 interval=setInterval(async()=>{
  if(!running||busy)return;
  busy=true;
  try{const detections=await face.detectSingleFace(video,new face.TinyFaceDetectorOptions()).withFaceExpressions();if(running&&detections?.expressions)frames.push({...detections.expressions});}
  catch{}finally{busy=false;if(running){idx=(idx+1)%palette.length;color=palette[idx]!;}}
 },500);
 progress=setInterval(()=>{if(running)onProgress(Math.min(12,(performance.now()-started)/1000));},100);
 finish=setTimeout(()=>{
  if(!running)return;
  const result=selectObservedAura(frames),duration=Math.round(performance.now()-started);
  stop();onFinish(result,frames.length,duration);
 },12000);
 void processFrame();
 return stop;
}
