/** Read-only SCD operator report. Use the active API environment. */
import {existsSync,readFileSync} from 'node:fs';
import {PrismaClient} from '@prisma/client';
import {discoverySnapshot,probeGrowthSources} from '../apps/api/src/news-smart-discovery.ts';
import {selectedNewsSources} from '../apps/api/src/news-sources.ts';
if(existsSync('.env'))process.loadEnvFile('.env');
// Operator may pass the active process's allowlisted environment via stdin.
if(process.argv.includes('--runtime-env'))Object.assign(process.env,JSON.parse(readFileSync(0,'utf8')));
if(process.argv.includes('--probe-growth')){
 const probe=await probeGrowthSources();
 console.log('SCD_GROWTH_PROBE '+JSON.stringify(probe));
 if(probe.provenEligibleFeeds>0)console.log('PASS: SCD_GROWTH_SOURCE_PREFLIGHT');
 else{console.log('BLOCKED: SCD_NO_ELIGIBLE_GROWTH_SOURCE');process.exitCode=3;}
}else{
const db=new PrismaClient();
try{
 const snapshot=await discoverySnapshot(db);
 console.log('SCD_REPORT '+JSON.stringify(snapshot));
 for(const source of selectedNewsSources().rss){
  const last=await db.newsSourceScan.findFirst({where:{sourceKey:source.key},orderBy:{createdAt:'desc'},select:{status:true,candidates:true,accepted:true,duplicates:true,rejected:true,createdAt:true,rejectionReasons:true,failure:true}});
  console.log('SCD_SOURCE '+JSON.stringify({key:source.key,topic:source.hint,last}));
 }
 console.log('PASS: SCD_READ_ONLY_REPORT');
}finally{await db.$disconnect();}
}
