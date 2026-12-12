/** Offline Prisma migration history comparison. Input from a disposable restore only.
 * Never connects to a DB, edits SQL or rewrites migration history. */
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const sha=b=>createHash('sha256').update(b).digest('hex');
const NAME=/^\d{14}_[a-zA-Z0-9_]+$/;
const CHECKSUM=/^[0-9a-f]{64}$/i;
export function compareHistory(rows,files){
 if(!Array.isArray(rows)||rows.length>1000||!(files instanceof Map)||files.size>1000)throw Error('invalid history input');
 const seen=new Map(),issues=[],rolledBack=[],applied=[];
 for(const row of rows){
  if(!row||typeof row.migration_name!=='string'||!NAME.test(row.migration_name)||typeof row.checksum!=='string'||!CHECKSUM.test(row.checksum))throw Error('invalid migration row');
  const name=row.migration_name,expected=row.checksum.toLowerCase();
  if(row.rolled_back_at){rolledBack.push(name);continue;}
  if(!row.finished_at){issues.push({name,kind:'unfinished_migration'});continue;}
  if(seen.has(name)){issues.push({name,kind:'duplicate_applied_migration'});continue;}
  seen.set(name,expected);
  const file=files.get(name);
  if(!file){issues.push({name,kind:'applied_file_missing',databaseChecksum:expected});continue;}
  const raw=sha(file),lf=sha(file.toString('utf8').replace(/\r\n/g,'\n')),crlf=sha(file.toString('utf8').replace(/\r\n/g,'\n').replace(/\n/g,'\r\n'));
  if(raw!==expected)issues.push({name,kind:lf===expected||crlf===expected?'line_ending_difference':'checksum_mismatch',databaseChecksum:expected,fileChecksum:raw,lfChecksum:lf,crlfChecksum:crlf});
  applied.push(name);
 }
 return {version:1,appliedCount:applied.length,pending:[...files.keys()].filter(n=>!seen.has(n)).sort(),rolledBack,issues,rawChecksumsMatch:issues.length===0,scope:'Offline comparison only; line-ending matches are diagnostic, not permission to change SQL/history.'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3||statSync(process.argv[2]).size>2000000)throw Error('Usage: node tools/news-migration-history-audit.mjs <disposable-history.json>');
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'../apps/api/prisma/migrations');
 const files=new Map(readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()&&NAME.test(e.name)).map(e=>[e.name,readFileSync(join(root,e.name,'migration.sql'))]));
 const result=compareHistory(JSON.parse(readFileSync(process.argv[2],'utf8')),files);
 console.log(JSON.stringify(result,null,2));
 if(!result.rawChecksumsMatch)process.exitCode=1;
}
