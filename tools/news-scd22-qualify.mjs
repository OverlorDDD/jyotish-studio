/** Focused SCD22 read-only qualification. One shortlisted key, local XML only.
 * No network, DB, Azure, activation or bulk re-probe. Supply feed XML from a
 * permitted retrieval; public access alone does not prove reuse rights. */
import {readFileSync,statSync} from 'node:fs';
import {isScd21RightsHeld} from '../apps/api/src/news-sources.ts';
import {SCD21_QUALIFIED} from '../apps/api/src/news-scd21-qualified.ts';
import {assessSourceFeed} from '../apps/api/src/news-source-qualification.ts';
const [key,file,...extra]=process.argv.slice(2);
if(!key||!file||extra.length)throw Error('Usage: node --experimental-strip-types tools/news-scd22-qualify.mjs <shortlist-key> <local-feed.xml>');
if(isScd21RightsHeld(key))throw Error('Publisher on rights hold');
const source=SCD21_QUALIFIED.find(s=>s.key===key);
if(!source)throw Error('Unknown shortlist key');
const st=statSync(file);
if(!st.isFile()||st.size>1500000)throw Error('Local XML must be a regular file <= 1.5 MB');
const xml=readFileSync(file,'utf8');
if(Buffer.byteLength(xml)>1500000)throw Error('Feed too large');
const candidate={key:source.key,topic:source.hint,url:source.url,publisher:new URL(source.url).hostname.replace(/^www\./,''),provenance:'SCD21 shortlisted, operator supplied local XML'};
const report=assessSourceFeed(candidate,xml,Date.now(),'metadata-only');
console.log(JSON.stringify({...report,rightsApproved:false,scope:'Technical qualification only; not an activation decision or future yield promise'},null,2));
