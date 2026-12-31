/** The shelf: finished columns without dates. For topic pages, by hand:
 * the daily run does not take them, because a column without a date is not news (TOPICS.md). Each is used once. */
import {COLUMNS_1} from './columns-1.mjs';
import {COLUMNS_2} from './columns-2.mjs';
export const COLUMNS=[...COLUMNS_1,...COLUMNS_2];
export const stored=x=>({kind:'rubric',topic:x.topic,rubric:{uk:'Колонка',en:'Column'},indexable:false,uk:x.uk,en:x.en,sources:[],links:[{path:x.link[0],label:{uk:x.link[1],en:x.link[2]}}],key:'column:'+x.id});
