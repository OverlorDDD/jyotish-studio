import {worldIndex,SUBJECT} from '../news-writer/world.mjs';import {normalize,cluster,pick,TOPICS} from '../news-writer/leads.mjs';import {newsBrief} from '../news-writer/run.mjs';
const now=Date.now();console.time('t');const rows=await worldIndex(now);console.timeEnd('t');
for(const t of TOPICS){const n=normalize(rows.filter(r=>SUBJECT[t].test(r.title)),t,now),g=pick(cluster(n),[],now);console.log('\n## '+t,n.length,'titles',g.length,'groups');
 console.log(n.slice(0,70).map(i=>'   - '+i.title.slice(0,110)+' | '+i.publisher).join('\n'));for(const x of g.slice(0,12))console.log(' *',x.items.length,'/',x.size,x.title,'|',x.items.slice(0,4).map(i=>i.publisher).join(','));
 let read=0;for(const x of g.slice(0,4)){const b=await newsBrief(t,x);console.log('   read:',b?b.sources.map(s=>s.publisher+' '+b.sourceTexts.length).join(', '):'no two sources');}}
