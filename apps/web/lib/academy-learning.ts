// Client-safe protocol; no private exam key or server imports.
export const LESSON_IDS=['your-first-birth-chart','signs-and-grahas','lagna-and-houses','moon-and-nakshatras','first-chart-reading'] as const;
export const PRACTICE_TOTALS=[8,9,10,10,10] as const;
export type Practice={correct:number;total:number};
export type LearningState=Record<string,{scene?:number;practice?:Practice}>;
export type ProgressEvent={scene:number;practice?:Practice;action?:'continue'};
export function lessonHref(locale:string,id:string){return '/'+locale+'/academy?language=en&lesson='+encodeURIComponent(id);}
export function resumeLesson(completed:readonly string[],last:string|null){return LESSON_IDS.find(id=>id===last&&!completed.includes(id))||LESSON_IDS.find(id=>!completed.includes(id))||LESSON_IDS[4];}
export function nextLesson(completed:readonly string[],id:string){const remaining=LESSON_IDS.filter(x=>x!==id&&!completed.includes(x));return remaining.find(x=>LESSON_IDS.indexOf(x)>LESSON_IDS.findIndex(y=>y===id))||remaining[0]||null;}
export function parsePlayerProgress(data:unknown,lessonId:string):ProgressEvent|null{
 if(!data||typeof data!=='object'||Array.isArray(data))return null;const d=data as Record<string,unknown>;
 if(d.type!=='galaxiora:academy-progress:v1'||d.lesson!==lessonId||Object.keys(d).some(k=>!['type','lesson','scene','practice','action'].includes(k)))return null;
 const i=LESSON_IDS.findIndex(id=>id===lessonId);if(i<0||typeof d.scene!=='number'||!Number.isInteger(d.scene)||d.scene<1||d.scene>11)return null;
 if(d.action!==undefined&&d.action!=='continue')return null;
 if(d.practice===undefined)return d.action===undefined?{scene:d.scene}:null;
 if(d.scene!==11||!d.practice||typeof d.practice!=='object'||Array.isArray(d.practice))return null;
 const p=d.practice as Record<string,unknown>;if(Object.keys(p).length!==2||p.total!==PRACTICE_TOTALS[i]||typeof p.correct!=='number'||!Number.isInteger(p.correct)||p.correct<0||p.correct>PRACTICE_TOTALS[i])return null;
 return {scene:d.scene,practice:{correct:p.correct,total:PRACTICE_TOTALS[i]},...(d.action==='continue'?{action:'continue' as const}:{})};
}
