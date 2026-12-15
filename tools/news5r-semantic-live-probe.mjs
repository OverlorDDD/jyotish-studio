/** Explicit bounded live read of two owner-audit URLs at the CC BY publisher.
 * No DB, secrets, LLM, writes to production or article text in output. */
import {readArticleEvidence} from '../apps/api/src/news/semantic-page.mjs';
import {assess} from '../apps/api/src/news/semantic-taxonomy.mjs';
import {pinnedGet,robotsPolicy} from '../apps/api/src/news-safe-feed.mjs';
const inputs=[
 ['Why Smart Machines Still Can\'t Rebuild Their Own Factories','https://www.universetoday.com/articles/why-smart-machines-still-cant-rebuild-their-own-factories','2026-12-10T19:21:35Z'],
 ['The JWST Spots Exomoons and Other Oddities in Orion','https://www.universetoday.com/articles/the-jwst-spots-exomoons-and-other-oddities-in-orion','2026-12-14T20:08:44Z']
];
const rows=[];
for(const [title,url,published_at] of inputs){
 const input={source_key:'universe-today',source_topic:'astronomy',url,feed_url:'https://www.universetoday.com/rss.xml',title,categories:[],published_at,published_accuracy:'published',shadow_decision:'review',shadow_kind:'news',shadow_evidence:{identity:'verified',rights:'allowed',temporal:'recent',format:'news'}};
 const page=await readArticleEvidence(input,{allowedKeys:new Set(['universe-today']),get:pinnedGet,robots:robotsPolicy});
 const outcome=page?assess({...input,categories:page.labels.length?page.labels:input.categories,published_at:page.publishedAt??published_at},Date.now(),page.paragraph):null;
 rows.push({url,readable:!!page,firstParagraph:!!page?.paragraph,publicationDate:page?.publishedAt??null,modifiedDate:page?.modifiedAt??null,conflict:page?.publicationConflict??null,topic:outcome?.topic??null,via:outcome?.via??null});
 // One source, no rapid retries.
 await new Promise(r=>setTimeout(r,3000));
}
console.log(JSON.stringify({status:rows.some(r=>r.firstParagraph&&!r.conflict)?'LIVE_PAGE_EVIDENCE_PASS':'LIVE_PAGE_EVIDENCE_BLOCKED',rows},null,2));
