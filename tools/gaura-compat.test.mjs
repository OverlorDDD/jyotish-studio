import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveAuraReading,selectObservedAura,PALETTE,EXPRESSIONS,dayCount,cycle,biorhythms} from '../apps/web/lib/aura/core.ts';
const reference=(frames,r)=>{
 const totals=Object.fromEntries(EXPRESSIONS.map(k=>[k,0]));
 for(const f of frames)for(const k in totals)if(f[k]&&f[k]>0.25)totals[k]+=f[k];
 let dominant='neutral',max=0;
 for(const [k,v] of Object.entries(totals))if(k!=='neutral'&&v>max){dominant=k;max=v;}
 const colors={happy:'#ec4899',angry:'#ef4444',sad:'#451a03',surprised:'#fef08a',fearful:'#a855f7',disgusted:'#34d399'};
 return max>0.35&&colors[dominant]?colors[dominant]:null;
};
test('legacy expression mapping, threshold and tie order',()=>{
 for(const e of EXPRESSIONS)for(const v of [0,.25,.25001,.35,.35001,1])for(const r of [0,.2,.99]){
 const f=[{[e]:v,neutral:.9}];assert.equal(selectObservedAura(f).reading?.color??null,reference(f,r));}
 assert.equal(selectObservedAura([{happy:.26},{happy:.26}]).reading.color,'#ec4899');
 assert.equal(selectObservedAura([{happy:.5,angry:.5}]).reading.color,'#ec4899');
});
test('neutral-only trace is not assigned a color',()=>{assert.equal(selectObservedAura([{neutral:1}]).reading,null);});
test('1000 seeded synthetic frame fixtures against original behavior',()=>{let seed=17;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};for(let i=0;i<1000;i++){const frames=Array.from({length:i%25},()=>Object.fromEntries(EXPRESSIONS.map(k=>[k,rng()])));const r=rng();assert.equal(selectObservedAura(frames).reading?.color??null,reference(frames,r));}});
test('calendar and four backend cycles',()=>{assert.equal(dayCount('2024-02-28','2024-03-01'),2);assert.deepEqual(biorhythms('2000-01-01','2000-01-01'),[50,50,50,50]);assert.equal(cycle(7,28),100);assert.equal(cycle(21,28),0);for(const v of ['2026-02-30','2026-13-01','abc','2027-01-01'])assert.throws(()=>dayCount(v,'2026-12-01'));});

test('three identical expression traces yield the same color without calling random',()=>{const frames=Array.from({length:20},()=>({neutral:.60,happy:.30,sad:.05}));for(let i=0;i<3;i++){const reading=selectObservedAura(frames).reading;assert.deepEqual(reading,{color:'#ec4899',method:'expression'});}});

// Profile selection tests run independently from the browser.

import {selectBirthDate,validBirthDate} from '../apps/web/lib/aura/birth-profile.ts';
test('birth date required and validated',()=>{assert.equal(validBirthDate('','2026-12-01'),false);assert.equal(validBirthDate('2026-12-02','2026-12-01'),false);assert.equal(validBirthDate('1992-05-18','2026-12-01'),true);});
test('only primary or sole owned natal chart can prefill',()=>{const a={id:'a',date:'1992-05-18'},b={id:'b',date:'1990-07-21'},day='2026-12-01';assert.deepEqual(selectBirthDate({profile:{primaryChartId:'b'},charts:[a,b]},day),{date:b.date,source:'primary'});assert.deepEqual(selectBirthDate({charts:[a]},day),{date:a.date,source:'single'});for(const p of [null,{charts:[]},{charts:[a,b]},{profile:{primaryChartId:'other'},charts:[a]},{charts:[a],staleSelectedChart:true},{charts:[{date:'2027-01-01'}]}])assert.equal(selectBirthDate(p,day),null);});

import ts from 'typescript';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
test('Aura TS/TSX source parses before starting Next.js',()=>{
 const dirs=['apps/web/app/components/aura','apps/web/lib/aura','apps/web/app/[locale]/aura'];
 const paths=dirs.flatMap(dir=>readdirSync(dir).filter(n=>/\.tsx?$/.test(n)).map(n=>join(dir,n)));
 for(const path of paths){
  const source=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,path.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  assert.equal(source.parseDiagnostics.length,0,path+': '+source.parseDiagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')).join('; '));
 }
});

import {auraReport} from '../apps/web/lib/aura/report-content.ts';
test('all seven colors have complete UK/EN report sections',()=>{for(const color of PALETTE)for(const locale of ['uk','en']){const r=auraReport(color,locale);assert.equal(r.practices.length,4);assert.ok(r.source.endsWith('.json'));for(const [key,value] of Object.entries(r))if(key!=='practices')assert.ok(typeof value==='string'&&value.trim().length>0);for(const p of r.practices)assert.ok(p.title.trim()&&p.description.trim());}});

test('report source and ordered practice count are locale-independent',()=>{const files=['violeta.json','rosa.json','verde.json','amarillo.json','azul.json','rojo.json','marron.json'];PALETTE.forEach((color,i)=>{const uk=auraReport(color,'uk'),en=auraReport(color,'en');assert.equal(uk.source,files[i]);assert.equal(en.source,uk.source);assert.equal(uk.practices.length,4);assert.equal(en.practices.length,4);});});

test('observed scan never creates a random color',()=>{for(const frames of [[],[{neutral:1}],[{happy:.25}],[{happy:.35}]])assert.equal(selectObservedAura(frames).reading,null);for(const [key,color] of [['happy','#ec4899'],['angry','#ef4444'],['sad','#451a03'],['surprised','#fef08a'],['fearful','#a855f7'],['disgusted','#34d399']])assert.deepEqual(selectObservedAura([{[key]:.36}]).reading,{color,method:'expression'});});
test('original winning color preserved for all qualifying traces',()=>{for(let i=1;i<=1000;i++){const frames=Array.from({length:i%24},(_,j)=>Object.fromEntries(EXPRESSIONS.map((k,n)=>[k,((i*17+j*31+n*13)%101)/100])));const got=selectObservedAura(frames).reading;assert.equal(got?.color??null,reference(frames,0));}});

test('expanded source sections exist in both languages',()=>{for(const color of PALETTE)for(const locale of ['uk','en']){const r=auraReport(color,locale);for(const field of ['analysis','chakra','name'])assert.ok(r[field].trim().length>0);}});


test('neutral fallback is stable within the session and all seven colors are available',()=>{const neutral=selectObservedAura([{neutral:1}]);for(let i=0;i<7;i++){const first=resolveAuraReading(neutral,1,null,()=> (i+.5)/7);assert.deepEqual(first,{color:PALETTE[i],method:'symbolic-random'});assert.deepEqual(resolveAuraReading(neutral,1,first.color,()=>{throw Error('random must not run again');}),{color:PALETTE[i],method:'session-reuse'});}assert.equal(resolveAuraReading(neutral,0,null,()=>{throw Error('no face');}),null);assert.deepEqual(resolveAuraReading(selectObservedAura([{happy:.9}]),1,PALETTE[0],()=>{throw Error('observed color');}),{color:'#ec4899',method:'expression'});});
test('single public Aura page and no separate biorhythm or embed routes',()=>{for(const path of ['apps/web/app/[locale]/biorhythm/page.tsx','apps/web/app/embed/v1/aura/page.tsx','apps/web/app/embed/v1/biorhythm/page.tsx'])assert.throws(()=>readFileSync(path,'utf8'),{code:'ENOENT'});assert.doesNotMatch(readFileSync('apps/web/app/components/aura/PartnerMenu.tsx','utf8'),/biorhythm/);});

test('partner chevron is a centered vector and retired links stay absent',()=>{const p=readFileSync('apps/web/app/components/aura/PartnerMenu.tsx','utf8');assert.match(p,/<svg className=\{styles.chevron\}/);assert.doesNotMatch(p,/⌄|biorhythm/);const report=readFileSync('apps/web/app/components/aura/AuraReport.tsx','utf8');assert.doesNotMatch(report,/r\.(guides|elements|invocation|ray|mantra|metaphysics)/);});

import {fingerprint} from './gaura-verify-models.mjs';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
test('only published MediaPipe empty data stub is accepted and hashed',()=>{const root=mkdtempSync(join(tmpdir(),'gaura-stub-'));try{mkdirSync(join(root,'mediapipe'));const stub='mediapipe/selfie_segmentation_solution_simd_wasm_bin.data';writeFileSync(join(root,stub),'');assert.deepEqual(fingerprint(root)[stub],{bytes:0,sha256:'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'});writeFileSync(join(root,'mediapipe','broken.wasm'),'');assert.throws(()=>fingerprint(root),/Empty model asset/);}finally{rmSync(root,{recursive:true,force:true});}});
