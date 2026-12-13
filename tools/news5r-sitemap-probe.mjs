/** Offline, fixed endpoint, at most 20 head metadata requests. No production writes. */
import {writeFileSync} from 'node:fs';
import {probeFeed} from '../apps/api/src/news-safe-feed.mjs';
import {RSS_SOURCES,isScd21RightsHeld} from '../apps/api/src/news-sources.ts';
import {evergreenSitemapCandidates,archivePageEvidence,EVERGREEN_SITEMAP_LEADS} from '../apps/api/src/news/sitemap-discovery.ts';
import {publisherDomain} from '../apps/api/src/news-domain.ts';
const out=process.argv[2]||'news5r-sitemap-evidence.json',results=[];
for(const lead of EVERGREEN_SITEMAP_LEADS){
 const source=RSS_SOURCES.find(s=>s.key===lead.sourceKey);
 if(!source||isScd21RightsHeld(source.key)||publisherDomain(source.url)!==publisherDomain(lead.url)){results.push({sourceKey:lead.sourceKey,status:'held_or_unregistered'});continue;}
 const result={sourceKey:source.key,endpoint:lead.url,status:'unavailable',leads:[],pages:[],errors:[]};results.push(result);
 try{
  const response=await probeFeed(lead.url,undefined,undefined,'news-sitemap');
  const leads=evergreenSitemapCandidates(response.xml,lead.url,100);
  result.leads=leads;result.status=leads.length?'ok':'no_leads';
  for(const candidate of leads.slice(0,20)){
   await new Promise(resolve=>setTimeout(resolve,5000));
   try{
    const page=await probeFeed(candidate.url,undefined,undefined,'article-meta');
    const evidence=archivePageEvidence(page.xml,page.finalUrl,candidate.lastModifiedHint);
    if(evidence)result.pages.push(evidence);
    else result.errors.push({url:candidate.url,reason:'no verified head identity/title'});
   }catch(error){const reason=String(error).slice(0,160);result.errors.push({url:candidate.url,reason});if(/robots|429|403|503|retry/i.test(reason))break;}
  }
 }catch(error){result.errors.push({reason:String(error).slice(0,160)});}
}
const report={capturedAt:new Date().toISOString(),scope:'offline sitemap discovery and title/date metadata only; not runtime approval, not publication; undated leads remain undated',results};
writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log('NEWS5R_SITEMAP_PROBE '+JSON.stringify(results.map(r=>({key:r.sourceKey,status:r.status,leads:r.leads?.length??0,pages:r.pages?.length??0,dated:r.pages?.filter(p=>p.publishedAt).length??0,errors:r.errors?.length??0,firstError:r.errors?.[0]?.reason}))));
