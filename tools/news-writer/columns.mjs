/** The shelf: finished columns without dates. They stand in when the free models fail a topic,
 * so the page is never empty and nothing weak is printed to fill it. Each is used once. */
import {COLUMNS_1} from './columns-1.mjs';
import {COLUMNS_2} from './columns-2.mjs';
export const COLUMNS=[...COLUMNS_1,...COLUMNS_2];
export const nextColumn=(topic,used,shelf=COLUMNS)=>shelf.find(x=>x.topic===topic&&!used.includes(x.id))||null;
/** How many finished columns are left for each topic: the report warns before the shelf is empty. */
export const left=(topics,used,shelf=COLUMNS)=>Object.fromEntries(topics.map(t=>[t,shelf.filter(x=>x.topic===t&&!used.includes(x.id)).length]));
export const stored=x=>({kind:'rubric',topic:x.topic,rubric:{uk:'Колонка',en:'Column'},indexable:false,uk:x.uk,en:x.en,sources:[],links:[{path:x.link[0],label:{uk:x.link[1],en:x.link[2]}}],key:'column:'+x.id});
