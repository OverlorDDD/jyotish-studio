import type {NewsTopic} from './news-public';
type Pick={topic:NewsTopic;source:string;url:string;label:{uk:string;en:string}};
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
export function discussionPicks(topic?:NewsTopic){return topic?picks.filter(p=>p.topic===topic):picks.filter((p,i)=>picks.findIndex(q=>q.topic===p.topic)===i);}
