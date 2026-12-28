// Server-owned allowlist. Public identifiers never imply entitlement.
export type AcademyCourse={revision:string;slug:string;lessonIds:readonly string[];practiceTotals:readonly number[];bankHash:string;title:string;level:string;certificatePrefix:string;adminOnly:boolean;lessonsOnly?:boolean};
export const LEVEL_I={
 revision:'jyotish-beginner-i-en-v1',slug:'beginner-i',
 lessonIds:['your-first-birth-chart','signs-and-grahas','lagna-and-houses','moon-and-nakshatras','first-chart-reading'],
 practiceTotals:[8,9,10,10,10],bankHash:'d7e930cd9e340f09efdadde856ead4d02e59f0506c80b7e4a74efa23d6bba439',
 title:'Foundations of Vedic Astrology',level:'Beginner I',certificatePrefix:'GA-JY-I-',adminOnly:false
} as const satisfies AcademyCourse;
export const LEVEL_II={
 revision:'jyotish-beginner-ii-en-v1',slug:'beginner-ii',
 lessonIds:['planetary-dignity','planetary-relationships','planetary-aspects','planetary-strength','integrated-chart-interpretation'],
 practiceTotals:[10,10,10,10,10],bankHash:'c6aacc90eee3da3bdb7c9fabdd26727c0365a84abcd8a3b3ec2be38a64af6b1e',
 title:'Planetary Strength & Chart Interpretation',level:'Beginner II',certificatePrefix:'GA-JY-II-',adminOnly:true
} as const satisfies AcademyCourse;
export const LEVEL_III={
 revision:'jyotish-practitioner-iii-en-v1',slug:'practitioner-iii',
 lessonIds:["house-roles-yogakaraka","planetary-yogas","navamsa-d9","dashamsa-d10","integrated-varga-reading"],
 practiceTotals:[10,10,10,10,10],bankHash:'239270232900950a3368be0974cc6f8447ac05a17ef7ddb6aa3a6f79bb6f5ca6',
 title:'Planetary Yogas & Divisional Chart Practice',level:'Practitioner III',certificatePrefix:'GA-JY-III-',adminOnly:true
} as const satisfies AcademyCourse;
export const LEVEL_IV={
 revision:'jyotish-timing-iv-en-v1',slug:'timing-iv',
 lessonIds:['vimshottari-foundations','mahadasha-antardasha','period-rulers','gochar-natal-references','timing-synthesis'],
 practiceTotals:[10,10,10,10,10],bankHash:'3b971a415a81cf9ec05d6db58366e93b6e915858befcd89cd346002059da0c5b',
 title:'Timing & Predictive Techniques',level:'Practitioner IV',certificatePrefix:'GA-JY-IV-',adminOnly:true
} as const satisfies AcademyCourse;
// Five stages of one consultation. Use the authenticated asset routes, as for II–IV.
export const LEVEL_V={
 revision:'jyotish-integrated-v-en-v1',slug:'integrated-v',
 lessonIds:["exhibition-credit","final-decision","planning-the-session","jupiter-returns","final-frame"],practiceTotals:[10,10,10,10,10],bankHash:'58dbccdb3711cee425670192ebd2b5c9ec73b5ff28571092f5c5cbf9afda8218',
 title:'Integrated Jyotish Practice',level:'Practitioner V',certificatePrefix:'GA-JY-V-',adminOnly:true
} as const satisfies AcademyCourse;
const courses:readonly AcademyCourse[]=[LEVEL_I,LEVEL_II,LEVEL_III,LEVEL_IV,LEVEL_V];
export function academyCourse(slug:string|null):AcademyCourse|null{return slug===null?LEVEL_I:courses.find(c=>c.slug===slug)??null;}
export function courseByRevision(revision:string):AcademyCourse|null{return courses.find(c=>c.revision===revision)??null;}
export function courseFromRequestUrl(url:string|undefined):AcademyCourse|null{
 try{const query=new URL(url||'/', 'http://academy.invalid').searchParams,values=query.getAll('course');return values.length<=1?academyCourse(values[0]??null):null;}catch{return null;}
}
// adminOnly marks the default preview boundary and private asset transport.
export function permitsCourse(course:AcademyCourse,role:string|undefined,access?:string):boolean{
 if(!course.adminOnly||role==='ADMIN')return true;
 return access==='students' && (role==='MEMBER'||role==='EXPERT'||role==='SUPPORT');
}
export const LEVEL_II_MEDIA=[
 {id:LEVEL_II.lessonIds[0],file:'lesson-01.html',hash:'4fb9dd5c9aae123f6442958c328d95ee1e22994b798364c341fbd893e1b6f1e5',speech:26},
 {id:LEVEL_II.lessonIds[1],file:'lesson-02.html',hash:'bae3167f87bae97a3f77d7d1d16fdad2deb69e7daaff8334fbfba12bc1804c6b',speech:28},
 {id:LEVEL_II.lessonIds[2],file:'lesson-03.html',hash:'d83aa93932aec9099c8f580d45b77ec03fa56df6f90072eb304dca6481a355a5',speech:29},
 {id:LEVEL_II.lessonIds[3],file:'lesson-04.html',hash:'e5d8f69df0084344246cb6186bd69743e2a278d05626060d9f5df922bd244e6f',speech:28},
 {id:LEVEL_II.lessonIds[4],file:'lesson-05.html',hash:'73983e94f2d0e8c12e21eba1acd52297e9112091b628da5a67e442a7e638cec9',speech:28},
] as const;

export const LEVEL_III_MEDIA=[
 {id:LEVEL_III.lessonIds[0],file:'lesson-01.html',hash:'8a679bedd1928fa882acce712cde2bd423f009f917285884a35e036404ffeef1',speech:29},
 {id:LEVEL_III.lessonIds[1],file:'lesson-02.html',hash:'f13b5454b831a2086f8b5f6b2e4f61ae79cc30bfcb97c8ab213d327890c5ea36',speech:29},
 {id:LEVEL_III.lessonIds[2],file:'lesson-03.html',hash:'f99eb8f90c1aadf8ded1acaa74afef836bd42f2e2e6d318bb947c750c5c719a7',speech:30},
 {id:LEVEL_III.lessonIds[3],file:'lesson-04.html',hash:'502e1dfda005ae86333cec898fb834a6dc1407aa9a30dd185a64f46c75c0f478',speech:30},
 {id:LEVEL_III.lessonIds[4],file:'lesson-05.html',hash:'50f78ef2396e19dc293c8df113476549dea675f1fae4d4e38ad347ccc8f87500',speech:30},
] as const;

export const LEVEL_IV_MEDIA=[
 {id:LEVEL_IV.lessonIds[0],file:'lesson-01.html',hash:'da655cc75e50c535db567199587e8790c5b0d283e8a278f12cdbc43211e0a5a4',speech:31},
 {id:LEVEL_IV.lessonIds[1],file:'lesson-02.html',hash:'7b2ced57d5c4590b06e9c73e77b835e8a234d2da0fda6e21efd9dacb3afda68c',speech:30},
 {id:LEVEL_IV.lessonIds[2],file:'lesson-03.html',hash:'6245d36c38b7f592bfcaf8e44df8cbffc5748355c9cecb6ee72859a9527a5ae4',speech:30},
 {id:LEVEL_IV.lessonIds[3],file:'lesson-04.html',hash:'c2351a9710138395a0ab3eb39ac95cbffa6391a339ef5ba438a398e403872560',speech:30},
 {id:LEVEL_IV.lessonIds[4],file:'lesson-05.html',hash:'308f5b2c5667aac6d9707c3600d4f33764b5cde34bd09bc79c43daabafe169d9',speech:30},
] as const;

export const LEVEL_V_MEDIA=[
 {id:LEVEL_V.lessonIds[0],file:'lesson-01.html',hash:'8c4b7c10aa289971324d94e2079e25afc8b8346ec9c0a5ea6bec658707179406',speech:30},
 {id:LEVEL_V.lessonIds[1],file:'lesson-02.html',hash:'0a7365b7d20f959ba93a8cb33ca20d1e038eda6c2f5a99352342302cc28532f2',speech:30},
 {id:LEVEL_V.lessonIds[2],file:'lesson-03.html',hash:'1e764c60463d70b4e28a8b10fb3a1e8e2eaf93853daa3b78ac79bc197f76aba1',speech:30},
 {id:LEVEL_V.lessonIds[3],file:'lesson-04.html',hash:'69e65c9311afa38f92c20fb528cf72f9813b53097a84d1b5a266d6dd88a267ad',speech:30},
 {id:LEVEL_V.lessonIds[4],file:'lesson-05.html',hash:'4b9ab9e2fb9604212a3186c25f383a542e204673ad29757efd79e3dbece2f14a',speech:30},
] as const;
