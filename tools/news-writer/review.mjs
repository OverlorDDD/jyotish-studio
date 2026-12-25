/** The owner's button: show an article to Google, take it back, hide it, or publish the trial ones.
 * node tools/news-writer/review.mjs <news-data dir> <action> "<ids>" */
import {pathToFileURL} from 'node:url';
import {openStore} from './store.mjs';
export const ACTIONS={'google-yes':a=>({...a,status:'live',indexable:true}),'google-no':a=>({...a,indexable:false}),publish:a=>({...a,status:'live'}),hide:a=>({...a,status:'hidden',indexable:false})};
export function review(dir,action,ids){
 if(!Object.hasOwn(ACTIONS,action))throw Error('Unknown action');
 const list=[...new Set(ids.toLowerCase().split(/[\s,;]+/).filter(Boolean))];
 if(!list.length||list.length>50||!list.every(i=>/^[0-9a-f]{8}$/.test(i)))throw Error('Give 1–50 codes of eight characters, for example 1a2b3c4d');
 const store=openStore(dir),missing=list.filter(i=>!store.has(i));
 if(missing.length)throw Error('No such article: '+missing.join(', '));
 for(const id of list)store.put(ACTIONS[action](store.get(id)));
 store.flush();return list;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log('Done: '+review(process.argv[2],process.argv[3],process.argv[4]||'').join(', '));
