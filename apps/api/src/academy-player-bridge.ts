export function bridgeSource(lesson:string,total:number){
 return `(()=>{'use strict';const lesson=${JSON.stringify(lesson)},total=${total};
 if(window.parent===window)return;
 const root=document.getElementById('openmaic-player');if(!root)return;
 let lastScene=0,lastScore='',scheduled=false,lastPractice=null;
 const button=document.createElement('button');button.type='button';button.dataset.testid='academy-return-to-course';button.textContent='Return to course \\u2014 next step \\u2192';button.hidden=true;
 Object.assign(button.style,{position:'fixed',right:'12px',bottom:'76px',zIndex:'100',maxWidth:'calc(100% - 24px)',border:'1px solid #ded6ff',borderRadius:'9px',padding:'12px 16px',background:'#5b21b6',color:'#fff',font:'600 15px system-ui',boxShadow:'0 3px 12px #0003',cursor:'pointer'});document.body.append(button);
 const placeButton=()=>{const host=document.fullscreenElement||document.body;if(button.parentElement!==host)host.append(button);};
 document.addEventListener('fullscreenchange',placeButton);
 button.addEventListener('click',()=>{if(lastPractice){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});send(11,lastPractice,'continue');}});
 const send=(scene,practice,action)=>{const message={type:'galaxiora:academy-progress:v1',lesson,scene,...(practice?{practice}:{}),...(action?{action}:{})};
 const origin=location.ancestorOrigins?.[0]==='https://www.galaxiora.com'?'https://www.galaxiora.com':'https://galaxiora.com';window.parent.postMessage(message,origin);};
 function scan(){scheduled=false;const element=root.querySelector('[data-testid="scene"]');if(!element)return;
 const raw=element.getAttribute('data-scene-index');if(raw===null||!/^\\d+$/.test(raw))return;const scene=Number(raw)+1;if(!Number.isInteger(scene)||scene<1||scene>11)return;
 const score=scene===11&&element.getAttribute('data-scene-type')==='quiz'&&root.querySelector('[data-testid="quiz-score"]');
 const match=score&&/(\\d+)\\s*\\/\\s*(\\d+)\\s*$/.exec(score.textContent||'');
 const correct=match?Number(match[1]):-1,valid=!!match&&Number(match[2])===total&&correct>=0&&correct<=total;
 const key=valid?correct+'/'+total:'';lastPractice=valid?{correct,total}:null;button.hidden=!valid;
 if(scene!==lastScene||key!==lastScore){lastScene=scene;lastScore=key;send(scene,valid?{correct,total}:undefined);}
 }
 const schedule=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(scan);}};
 new MutationObserver(schedule).observe(root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-scene-index']});
 schedule();window.addEventListener('pageshow',schedule);
 })();`;
}
