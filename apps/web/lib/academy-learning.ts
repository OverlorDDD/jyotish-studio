// Client-safe protocol; no private exam key or server imports.
export const LESSON_IDS=['your-first-birth-chart','signs-and-grahas','lagna-and-houses','moon-and-nakshatras','first-chart-reading'] as const;
export const PRACTICE_TOTALS=[8,9,10,10,10] as const;
export const LEVEL_II_IDS=['planetary-dignity','planetary-relationships','planetary-aspects','planetary-strength','integrated-chart-interpretation'] as const;
export const LEVEL_II_TOTALS=[10,10,10,10,10] as const;
export const LEVEL_III_IDS=['house-roles-yogakaraka','planetary-yogas','navamsa-d9','dashamsa-d10','integrated-varga-reading'] as const;
export const LEVEL_III_TOTALS=[10,10,10,10,10] as const;
export const LEVEL_IV_IDS=['vimshottari-foundations','mahadasha-antardasha','period-rulers','gochar-natal-references','timing-synthesis'] as const;
export const LEVEL_IV_TOTALS=[10,10,10,10,10] as const;
export const LEVEL_V_IDS=["exhibition-credit","final-decision","planning-the-session","jupiter-returns","final-frame"] as const;
export const LEVEL_V_TOTALS=[10,10,10,10,10] as const;
export type CourseSlug='beginner-i'|'beginner-ii'|'practitioner-iii'|'timing-iv'|'integrated-v';
export function courseLessonIds(course:CourseSlug):readonly string[]{return course==='integrated-v'?LEVEL_V_IDS:course==='timing-iv'?LEVEL_IV_IDS:course==='practitioner-iii'?LEVEL_III_IDS:course==='beginner-ii'?LEVEL_II_IDS:LESSON_IDS;}
export function coursePracticeTotals(course:CourseSlug):readonly number[]{return course==='integrated-v'?LEVEL_V_TOTALS:course==='timing-iv'?LEVEL_IV_TOTALS:course==='practitioner-iii'?LEVEL_III_TOTALS:course==='beginner-ii'?LEVEL_II_TOTALS:PRACTICE_TOTALS;}
export type Practice={correct:number;total:number};
export type LearningState=Record<string,{scene?:number;practice?:Practice}>;
export type ProgressEvent={scene:number;practice?:Practice;action?:'continue'};
export function lessonHref(locale:string,id:string,course:CourseSlug='beginner-i'){return '/'+locale+'/academy?language=en&lesson='+encodeURIComponent(id)+(course==='beginner-i'?'':'&course='+course);}
export function resumeLesson(completed:readonly string[],last:string|null,course:CourseSlug='beginner-i'){const ids=courseLessonIds(course);return ids.find(id=>id===last&&!completed.includes(id))||ids.find(id=>!completed.includes(id))||ids[4];}
export function nextLesson(completed:readonly string[],id:string,course:CourseSlug='beginner-i'){const ids=courseLessonIds(course),remaining=ids.filter(x=>x!==id&&!completed.includes(x));return remaining.find(x=>ids.indexOf(x)>ids.findIndex(y=>y===id))||remaining[0]||null;}
export function parsePlayerProgress(data:unknown,lessonId:string,course:CourseSlug='beginner-i'):ProgressEvent|null{
 const ids=courseLessonIds(course),totals=coursePracticeTotals(course);
 if(!data||typeof data!=='object'||Array.isArray(data))return null;const d=data as Record<string,unknown>;
 if(d.type!=='galaxiora:academy-progress:v1'||d.lesson!==lessonId||Object.keys(d).some(k=>!['type','lesson','scene','practice','action'].includes(k)))return null;
 const i=ids.findIndex(id=>id===lessonId);if(i<0||typeof d.scene!=='number'||!Number.isInteger(d.scene)||d.scene<1||d.scene>11)return null;
 if(d.action!==undefined&&d.action!=='continue')return null;
 if(d.practice===undefined)return d.action===undefined?{scene:d.scene}:null;
 if(d.scene!==11||!d.practice||typeof d.practice!=='object'||Array.isArray(d.practice))return null;
 const p=d.practice as Record<string,unknown>;if(Object.keys(p).length!==2||p.total!==totals[i]||typeof p.correct!=='number'||!Number.isInteger(p.correct)||p.correct<0||p.correct>totals[i])return null;
 return {scene:d.scene,practice:{correct:p.correct,total:totals[i]},...(d.action==='continue'?{action:'continue' as const}:{})};
}
