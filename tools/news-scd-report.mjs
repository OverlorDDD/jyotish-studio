/** Read-only SCD operator report. Use the active API environment. */
import {existsSync,readFileSync} from 'node:fs';
import {PrismaClient} from '@prisma/client';
import {publicCoverageSnapshot} from '../apps/api/src/news-public-coverage.ts';
import {summarizeScanEvidence} from '../apps/api/src/news-scan-evidence.ts';
import {discoverySnapshot,probeGrowthSources} from '../apps/api/src/news-smart-discovery.ts';
import {selectedNewsSources,SCD2_CANDIDATE_FEEDS} from '../apps/api/src/news-sources.ts';
import {parseXml,classifyWithReason} from '../apps/api/src/news-domain.ts';
if(existsSync('.env'))process.loadEnvFile('.env');
// Operator may pass the active process's allowlisted environment via stdin.
if(process.argv.includes('--runtime-env'))Object.assign(process.env,JSON.parse(readFileSync(0,'utf8')));
if(process.argv.includes('--probe-scd2-sources')){
 const now=Date.now(),rows=[];
 for(const source of SCD2_CANDIDATE_FEEDS){
  try{
   // Exact allowlisted HTTPS URL, no redirects, no credentials, no writes.
   const response=await fetch(source.url,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{Accept:'application/rss+xml,application/atom+xml,application/xml,text/xml','User-Agent':'GalaxioraNews/2.0 (+https://galaxiora.com/en/methodology)'}});
   if(!response.ok)throw Error('HTTP '+response.status);
   const reader=response.body.getReader(),decoder=new TextDecoder();let xml='',bytes=0;
   try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>1500000){await reader.cancel();throw Error('feed too large');}xml+=decoder.decode(value,{stream:true});}xml+=decoder.decode();}finally{reader.releaseLock();}
   const items=parseXml(xml,source.name),accepted=items.map(item=>classifyWithReason({...item,hint:source.hint,smartDiscovery:true,curatedSource:true,allowEvergreenArchive:true,allowSnippet:false})).filter(x=>x.article).map(x=>x.article);
   const confirmed=items.filter(x=>x.publishedAccuracy==='published'&&x.publishedAt.getTime()<=now);
   const fresh=(days)=>confirmed.filter(x=>now-x.publishedAt.getTime()<=days*86400000).length;
   const row={key:source.key,topic:source.hint,http:response.status,parsed:items.length,eligible:accepted.length,fresh24h:fresh(1),fresh7d:fresh(7),latestConfirmed:confirmed.map(x=>x.publishedAt.toISOString()).sort().at(-1)||null};
   rows.push(row);console.log('SCD2_SOURCE_PROBE '+JSON.stringify(row));
  }catch(error){console.log('SCD2_SOURCE_PROBE '+JSON.stringify({key:source.key,error:String(error).slice(0,180)}));}
 }
 console.log('SCD2_APPROVAL_CANDIDATES='+rows.filter(x=>x.eligible>0).map(x=>x.key).join(','));
 console.log('PASS: SCD2_PROBE_COMPLETE_NO_ACTIVATION');
}else if(process.argv.includes('--probe-growth')){
 const probe=await probeGrowthSources();
 console.log('SCD_GROWTH_PROBE '+JSON.stringify(probe));
 if(probe.provenEligibleFeeds>0)console.log('PASS: SCD_GROWTH_SOURCE_PREFLIGHT');
 else{console.log('BLOCKED: SCD_NO_ELIGIBLE_GROWTH_SOURCE');process.exitCode=3;}
}else{
const db=new PrismaClient();
try{
 const snapshot=await discoverySnapshot(db);
 console.log('SCD_REPORT '+JSON.stringify(snapshot));
 if(process.argv.includes('--evidence')){
  const now=new Date(),max=50000;
  const scans=await db.newsSourceScan.findMany({where:{createdAt:{gte:new Date(now.getTime()-30*86400000),lte:now}},orderBy:[{createdAt:'desc'},{id:'asc'}],take:max+1,select:{sourceKey:true,createdAt:true,status:true,candidates:true,accepted:true,duplicates:true,rejected:true,errors:true,rejectionReasons:true}});
  console.log('SCD21_PUBLIC_COVERAGE '+JSON.stringify(await publicCoverageSnapshot(db,now)));
  console.log('SCD21_SCAN_EVIDENCE '+JSON.stringify(summarizeScanEvidence(scans.slice(0,max),now,scans.length>max)));
 }
 for(const source of selectedNewsSources().rss){
  const last=await db.newsSourceScan.findFirst({where:{sourceKey:source.key},orderBy:{createdAt:'desc'},select:{status:true,candidates:true,accepted:true,duplicates:true,rejected:true,createdAt:true,rejectionReasons:true,failure:true}});
  console.log('SCD_SOURCE '+JSON.stringify({key:source.key,topic:source.hint,last}));
 }
 console.log('PASS: SCD_READ_ONLY_REPORT');
}finally{await db.$disconnect();}
}
