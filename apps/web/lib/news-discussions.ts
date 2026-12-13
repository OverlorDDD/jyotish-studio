import {validReference,type NewsTopic,type NewsReference} from './news-public.ts';
type Pick={topic:NewsTopic;source:string;url:string;dateLabel?:string;label:{uk:string;en:string}};
/** Editorial link descriptions in our own words; not copied forum titles or answers.
 * Public thread URLs checked 2026-12-13. No profiles, personal details, scraping or APIs. */
const picks:readonly Pick[]=[
 {topic:'meditation',source:'Buddhism Stack Exchange',url:'https://buddhism.stackexchange.com/questions/18165/during-meditation-how-do-i-focus',label:{uk:'Як повертати увагу до практики, коли думки відволікають',en:'Returning attention to meditation when the mind wanders'}},
 {topic:'meditation',source:'Buddhism Stack Exchange',url:'https://buddhism.stackexchange.com/questions/3327/meditation-techniques-for-beginners',label:{uk:'З яких медитативних практик почати знайомство з буддизмом',en:'Exploring first meditation practices in Buddhism'}},
 {topic:'vedic',source:'Hinduism Stack Exchange',url:'https://hinduism.stackexchange.com/questions/519/what-are-the-meditation-techniques-found-in-the-scriptures',label:{uk:'Медитативні традиції в індуїстських писаннях',en:'Meditative traditions in Hindu scriptures'}},
 {topic:'vedic',source:'Hinduism Stack Exchange',url:'https://hinduism.stackexchange.com/questions/5404/how-to-start-reading-bhagavad-gita',label:{uk:'Перші кроки у вивченні Бгаґавад-Ґіти',en:'Getting started with the study of the Bhagavad Gita'}},
 {topic:'self-development',source:'Physical Fitness Stack Exchange',url:'https://fitness.stackexchange.com/questions/41319/difference-in-stretching-routines-that-focus-on-flexibility-vs-mobility',label:{uk:'Чим відрізняються гнучкість і рухливість тіла',en:'Comparing flexibility and mobility in physical practice'}},
 {topic:'self-development',source:'Physical Fitness Stack Exchange',url:'https://fitness.stackexchange.com/questions/960/which-activities-increase-flexibility',label:{uk:'Які види рухової активності розвивають гнучкість',en:'Exploring movement disciplines that develop flexibility'}}
];
const ukLabels:Record<string,string>={
 'Concentration in meditation':'Концентрація під час медитації',
 'Reading and interpreting the Bhagavad Gita':'Читання і трактування Бгаґавад-Ґіти',
 'Principles of Vedic chart interpretation':'Принципи трактування ведичної карти',
 'Yoga posture and movement practice':'Практика асан і рухів у йозі',
 'Building flexibility and mobility':'Розвиток гнучкості й рухливості',
 'Amateur observation of the night sky':'Аматорські спостереження нічного неба'
};
const identity=(url:string)=>{const u=new URL(url);return u.hostname+u.pathname.split('/').slice(0,3).join('/');};
export function discussionPicks(topic?:NewsTopic,references:readonly NewsReference[]=[]){
 const dynamic:Pick[]=references.filter(r=>r.format==='forum'&&validReference(r)&&Object.prototype.hasOwnProperty.call(ukLabels,r.title)).map(r=>({topic:r.topic,source:r.publisher,url:r.url,dateLabel:r.dateLabel,label:{en:r.title,uk:ukLabels[r.title]}}));
 const unique=[...new Map([...picks,...dynamic].map(p=>[identity(p.url),p])).values()];
 const candidates=[...dynamic,...unique.filter(p=>!dynamic.some(d=>identity(d.url)===identity(p.url)))];
 if(topic)return candidates.filter(p=>p.topic===topic).slice(0,2);
 return candidates.filter((p,i)=>candidates.findIndex(q=>q.topic===p.topic)===i).slice(0,8);
}
