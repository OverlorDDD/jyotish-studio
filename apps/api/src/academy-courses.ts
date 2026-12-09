// Server-owned allowlist. Public identifiers never imply entitlement.
export type AcademyCourse={revision:string;slug:string;lessonIds:readonly string[];practiceTotals:readonly number[];bankHash:string;title:string;level:string;certificatePrefix:string;adminOnly:boolean};
export const LEVEL_I={
 revision:'jyotish-beginner-i-en-v1',slug:'beginner-i',
 lessonIds:['your-first-birth-chart','signs-and-grahas','lagna-and-houses','moon-and-nakshatras','first-chart-reading'],
 practiceTotals:[8,9,10,10,10],bankHash:'9f5a9133bbe80935cf379b6813d2892df251b88371ff0f553d9cb5914dd8babe',
 title:'Foundations of Vedic Astrology',level:'Beginner I',certificatePrefix:'GA-JY-I-',adminOnly:false
} as const satisfies AcademyCourse;
export const LEVEL_II={
 revision:'jyotish-beginner-ii-en-v1',slug:'beginner-ii',
 lessonIds:['planetary-dignity','planetary-relationships','planetary-aspects','planetary-strength','integrated-chart-interpretation'],
 practiceTotals:[10,10,10,10,10],bankHash:'e9a0d537750b8c7e3fdc7b5c8200423a0c54ff8944d6b9505d3f3776a2394ff9',
 title:'Planetary Strength & Chart Interpretation',level:'Beginner II',certificatePrefix:'GA-JY-II-',adminOnly:true
} as const satisfies AcademyCourse;
export function academyCourse(slug:string|null):AcademyCourse|null{return slug===null||slug===LEVEL_I.slug?LEVEL_I:slug===LEVEL_II.slug?LEVEL_II:null;}
export function courseByRevision(revision:string):AcademyCourse|null{return revision===LEVEL_I.revision?LEVEL_I:revision===LEVEL_II.revision?LEVEL_II:null;}
export function courseFromRequestUrl(url:string|undefined):AcademyCourse|null{
 try{const query=new URL(url||'/', 'http://academy.invalid').searchParams,values=query.getAll('course');return values.length<=1?academyCourse(values[0]??null):null;}catch{return null;}
}
export function permitsCourse(course:AcademyCourse,role:string|undefined):boolean{return !course.adminOnly||role==='ADMIN';}
export const LEVEL_II_MEDIA=[
 {id:LEVEL_II.lessonIds[0],file:'lesson-01.html',hash:'ccbc92a3240891fff8ac1d61136d25c91a86075aa797f1d890c834640d342515',speech:26},
 {id:LEVEL_II.lessonIds[1],file:'lesson-02.html',hash:'3b41be74ff27d884f0577847d1035efbb8d163dc7ea5f2723cf75985d9871061',speech:28},
 {id:LEVEL_II.lessonIds[2],file:'lesson-03.html',hash:'b7395bdf2223d92761ee9b7688b0c454d62e87cd2cd1c6a807cab2b3625ad5e8',speech:29},
 {id:LEVEL_II.lessonIds[3],file:'lesson-04.html',hash:'137064dbc2147d3e3d8d54492c5bdcc5f1a88e6f00c4f99186d30d5cc5147bea',speech:28},
 {id:LEVEL_II.lessonIds[4],file:'lesson-05.html',hash:'677cfdfcee706383639dd6352c5abd14d6e2ff2bd800ed061c125f68db2081ff',speech:28},
] as const;
