// Server-owned allowlist. Public identifiers never imply entitlement.
export type AcademyCourse={revision:string;slug:string;lessonIds:readonly string[];practiceTotals:readonly number[];bankHash:string;title:string;level:string;certificatePrefix:string;adminOnly:boolean};
export const LEVEL_I={
 revision:'jyotish-beginner-i-en-v1',slug:'beginner-i',
 lessonIds:['your-first-birth-chart','signs-and-grahas','lagna-and-houses','moon-and-nakshatras','first-chart-reading'],
 practiceTotals:[8,9,10,10,10],bankHash:'a7e08436165dc144ae0f0d1fd65cfc2ff92466c4ba26fdb0a5d62c7bede94fd6',
 title:'Foundations of Vedic Astrology',level:'Beginner I',certificatePrefix:'GA-JY-I-',adminOnly:false
} as const satisfies AcademyCourse;
export const LEVEL_II={
 revision:'jyotish-beginner-ii-en-v1',slug:'beginner-ii',
 lessonIds:['planetary-dignity','planetary-relationships','planetary-aspects','planetary-strength','integrated-chart-interpretation'],
 practiceTotals:[10,10,10,10,10],bankHash:'e9a0d537750b8c7e3fdc7b5c8200423a0c54ff8944d6b9505d3f3776a2394ff9',
 title:'Planetary Strength & Chart Interpretation',level:'Beginner II',certificatePrefix:'GA-JY-II-',adminOnly:true
} as const satisfies AcademyCourse;
export const LEVEL_III={
 revision:'jyotish-practitioner-iii-en-v1',slug:'practitioner-iii',
 lessonIds:["house-roles-yogakaraka","planetary-yogas","navamsa-d9","dashamsa-d10","integrated-varga-reading"],
 practiceTotals:[10,10,10,10,10],bankHash:'31be8b4f5f55579aefa2455ea655c32462028d9781863f88f95c31b4da641f8e',
 title:'Planetary Yogas & Divisional Chart Practice',level:'Practitioner III',certificatePrefix:'GA-JY-III-',adminOnly:true
} as const satisfies AcademyCourse;
export const LEVEL_IV={
 revision:'jyotish-timing-iv-en-v1',slug:'timing-iv',
 lessonIds:['vimshottari-foundations','mahadasha-antardasha','period-rulers','gochar-natal-references','timing-synthesis'],
 practiceTotals:[10,10,10,10,10],bankHash:'5c782490ab43554ec56d7dd399e008973b61fca1c49595228524ccdca954346d',
 title:'Timing & Predictive Techniques',level:'Practitioner IV',certificatePrefix:'GA-JY-IV-',adminOnly:true
} as const satisfies AcademyCourse;
const courses:readonly AcademyCourse[]=[LEVEL_I,LEVEL_II,LEVEL_III,LEVEL_IV];
export function academyCourse(slug:string|null):AcademyCourse|null{return slug===null?LEVEL_I:courses.find(c=>c.slug===slug)??null;}
export function courseByRevision(revision:string):AcademyCourse|null{return courses.find(c=>c.revision===revision)??null;}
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

export const LEVEL_III_MEDIA=[
 {id:LEVEL_III.lessonIds[0],file:'lesson-01.html',hash:'1f97834ed8d935c1627ec532a4c798f21738884d5db85876b9fc71c1faab3111',speech:29},
 {id:LEVEL_III.lessonIds[1],file:'lesson-02.html',hash:'dc269b6a8ff8abe4fafb62823289abbf5fa58b3deedeb0143b3e247720b0915c',speech:29},
 {id:LEVEL_III.lessonIds[2],file:'lesson-03.html',hash:'3a19d4cab2835861f220cf9344755e0af25cf5075c54a098c65ff290530438f5',speech:30},
 {id:LEVEL_III.lessonIds[3],file:'lesson-04.html',hash:'201eaf1eb2b83e277268ce3db6b5e78f9bde8ba40291a5ccd8ce359cebde5fe3',speech:30},
 {id:LEVEL_III.lessonIds[4],file:'lesson-05.html',hash:'c226c8a4dd61f228b70dae717855c0fa325df94d3b72a7a0d77b83822e97a496',speech:30},
] as const;

export const LEVEL_IV_MEDIA=[
 {id:LEVEL_IV.lessonIds[0],file:'lesson-01.html',hash:'7f696174da3d1539fb7846fed225e10d6828d1e1ba73358b7e3bfef5cf3cfa36',speech:31},
 {id:LEVEL_IV.lessonIds[1],file:'lesson-02.html',hash:'e1e9feb6fc934a6b3c031ff27a94f95d4633a7d35f11e3f936bea3f1cc6e78f6',speech:30},
 {id:LEVEL_IV.lessonIds[2],file:'lesson-03.html',hash:'f9fd7d094cd42e78433e1ba47b740a24b1172813547185a385ec98b76dd4baaf',speech:30},
 {id:LEVEL_IV.lessonIds[3],file:'lesson-04.html',hash:'6adaa4bfb5a7f9f6268aec478adb802bc2a5c8963ded114532f3008d23d5c6b8',speech:30},
 {id:LEVEL_IV.lessonIds[4],file:'lesson-05.html',hash:'bb6ed4927dd4439f0487d36589a4fd5cbbfafad1d0e5006ea993c88beda43228',speech:30},
] as const;
