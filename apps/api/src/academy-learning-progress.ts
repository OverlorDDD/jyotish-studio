import {LEVEL_I,type AcademyCourse} from './academy-courses.ts';
type Practice={correct:number;total:number};
type LessonProgress={scene?:number;practice?:Practice};
export type LearningProgress=Record<string,LessonProgress>;
function object(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
function validScene(v:unknown):v is number{return typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=11;}
function validPractice(v:unknown,total:number):v is Practice{return object(v)&&Object.keys(v).length===2&&v.total===total&&typeof v.correct==='number'&&Number.isInteger(v.correct)&&v.correct>=0&&v.correct<=total;}
export function learningProgress(value:unknown,course:AcademyCourse=LEVEL_I):LearningProgress{
 const totals=course.practiceTotals;
 const result:LearningProgress={};if(!object(value))return result;
 course.lessonIds.forEach((id,i)=>{const entry=value[id];if(!object(entry))return;const item:LessonProgress={};if(validScene(entry.scene))item.scene=entry.scene;if(validPractice(entry.practice,totals[i]))item.practice={correct:entry.practice.correct,total:entry.practice.total};if(Object.keys(item).length)result[id]=item;});
 return result;
}
export function updateLearningProgress(old:unknown,lesson:string,input:Record<string,unknown>,course:AcademyCourse=LEVEL_I){
 const totals=course.practiceTotals;
 const idx=course.lessonIds.findIndex(x=>x===lesson);
 if(idx<0||typeof input.complete!=='boolean'||Object.keys(input).some(k=>!['complete','scene','practice'].includes(k)))throw Error('PROGRESS_INVALID');
 if('scene'in input&&!validScene(input.scene))throw Error('SCENE_INVALID');
 if('practice'in input&&(!validPractice(input.practice,totals[idx])||input.scene!==11))throw Error('PRACTICE_INVALID');
 const progress=learningProgress(old,course),entry={...progress[lesson]};
 if(validScene(input.scene))entry.scene=input.scene;
 const practice=input.practice;
 if(validPractice(practice,totals[idx])&&(!entry.practice||practice.correct>=entry.practice.correct))entry.practice={correct:practice.correct,total:practice.total};
 if(Object.keys(entry).length)progress[lesson]=entry;
 // Practice scores are advisory, not authenticated proof of watching or examination.
 // Preserve the existing learner-confirmed completion rule and independent official exam.
 return {progress,complete:input.complete||!!(validPractice(practice,totals[idx])&&practice.correct*5>=practice.total*4)};
}
