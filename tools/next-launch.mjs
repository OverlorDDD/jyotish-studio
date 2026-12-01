import {spawn,spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const command=process.argv[2];
if(!['dev','start'].includes(command)){console.error('Expected dev or start');process.exit(2);}
const port=Number(process.env.WEB_PORT||3000);
if(!Number.isInteger(port)||port<1024||port>65535){console.error('Invalid WEB_PORT');process.exit(2);}
const root=resolve(here,'..');
// Build assets before local Next dev, just like npm prebuild does for production.
// Generator refuses any source other than the approved byte-locked galaxy spiral #6.
if(command==='dev'){
 const icons=spawnSync(process.execPath,[resolve(root,'tools/brand-icons-build.mjs')],{cwd:root,stdio:'inherit'});
 if(icons.status!==0){console.error('Approved galaxy #6 icon generation failed');process.exit(icons.status||1);}
}
// The browser-only Aura preview can run from a fresh clone without secrets.
// All normal dev/start paths retain the existing required .env behavior.
const envPath=resolve(root,'.env');
const envArgs=command==='dev'&&process.env.GAURA_PREVIEW_ENABLED==='1'&&!existsSync(envPath)?[]:['--env-file='+envPath];
const child=spawn(process.execPath,[...envArgs,resolve(root,'node_modules/next/dist/bin/next'),command,'--port',String(port),...(command==='start'?['--hostname','127.0.0.1']:[])],{cwd:resolve(root,'apps/web'),stdio:'inherit',env:process.env});
child.on('error',err=>{console.error(err.message);process.exitCode=1});
child.on('exit',(code,signal)=>{process.exitCode=code??(signal?1:0)});
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>child.kill(sig));
