import test from 'node:test';
import assert from 'node:assert/strict';
import {buildN6Brief,parseN6Response,inspectN6Response,n6ProviderPayload,planN6Repair,mergeN6Repair} from '../apps/api/src/reader-n6.ts';
const reader={version:'reader10-plain-1',language:'en',chapters:['self','money','work','love','home','path','timing','summary'].map(id=>({id,title:id,lead:'Original lead for '+id+'.',paragraphs:['Original paragraph for '+id+'.'],details:{paragraphs:['First source fact.','Second source fact.'],basis:'Local basis.',links:[]}}))};
const brief=buildN6Brief(reader);
const output=()=>({chapters:brief.chapters.map(c=>({id:c.id,lead:'A thoughtful interpretation for '+c.id+'.',paragraphs:[{text:'First distinct interpretation for '+c.id+' explains the relevant strengths in ordinary language while keeping the reader’s choices open and acknowledging competing influences.',evidenceIds:[c.evidence[0].id]},{text:'Second distinct interpretation for '+c.id+' develops a separate tension in daily life without inventing events or promising a particular outcome.',evidenceIds:[c.evidence[1].id]}]}))});
test('N6 replaces prose only, preserves local details and does not mutate classic',()=>{
 const original=JSON.stringify(reader),x=parseN6Response(JSON.stringify(output()),reader,brief);
 assert.ok(x);assert.equal(x.chapters.length,8);assert.deepEqual(x.chapters.map(c=>c.details),reader.chapters.map(c=>c.details));assert.ok(x.chapters.every(c=>c.evidenceIds.length===2));assert.equal(JSON.stringify(reader),original);
});
test('N6 rejects incomplete chapters, unknown evidence, technical claims, repeated paragraphs and truncation',()=>{
 for(const mutate of [x=>x.chapters.pop(),x=>x.chapters[0].paragraphs[0].evidenceIds=['work.0'],x=>x.chapters[0].lead='Mercury sits in D9.',x=>x.chapters[1].paragraphs[0].text=x.chapters[0].paragraphs[0].text,x=>x.chapters[0].paragraphs[1].evidenceIds=['self.0']]){
 const x=output();mutate(x);assert.equal(parseN6Response(JSON.stringify(x),reader,brief),null);
 }
 assert.equal(parseN6Response('{',reader,brief),null);
});

test('N6 provider path uses one structured request and falls back without accepting malformed documents',async()=>{
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 const {calculateChart}=await import('../packages/jyotish-core/src/index.ts');
 const chart=calculateChart({date:'2000-01-01',time:'12:00',timeZone:'UTC',latitude:0,longitude:0},{ayanamsa:23.8,ascendant:100,julianDay:2451545,backend:'synthetic',positions:['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'].map((name,i)=>({name,longitude:[335,72,345,350,255,15,332,120,300][i],speed:1}))});
 let calls=0;
 const opts={reader10:reader,order:['gemini','groq'],keys:{gemini:'fake',groq:'fake'},freeConfirmed:{gemini:true,groq:true},limit:()=>true,fetcher:async(_u,req)=>{
  calls++;const body=JSON.parse(req.body);assert.match(body.messages[0].content,/Return ONLY JSON/);
  assert.doesNotMatch(JSON.stringify(body),/2000-01-01|latitude|longitude/);
  return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(output())}}]}));
 }};
 const result=await generateDirectJyotish(chart,'en','2026-11-26',opts);
 assert.equal(calls,1);assert.equal(result.result.provider,'gemini');assert.equal(result.result.reader10.chapters.length,8);
 calls=0;const invalid=await generateDirectJyotish(chart,'en','2026-11-26',{...opts,fetcher:async()=>{calls++;return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:'not JSON'}}]}));}});
 assert.ok(calls>=2&&calls<=4);assert.equal(invalid.result,null);assert.equal(invalid.reason,'invalid_response');
});

test('N6.1 accepts a conventional JSON fence and optional context, but rejects missing required IDs and unchanged Reader prose',()=>{
 const x=output();
 assert.ok(parseN6Response('\x60\x60\x60json\n'+JSON.stringify(x)+'\n\x60\x60\x60',reader,brief));
 x.chapters[0].paragraphs[0].evidenceIds=['unknown'];
 assert.equal(inspectN6Response(JSON.stringify(x),reader,brief).reason,'unknown_evidence');
 const b={...brief,context:[{id:'shared.pattern',text:'Verified shared factor.'}]};
 const y=output();y.chapters[0].paragraphs[0].evidenceIds.push('shared.pattern');
 const enriched=parseN6Response(JSON.stringify(y),reader,b);assert.ok(enriched);assert.ok(enriched.chapters[0].details.paragraphs.includes('Verified shared factor.'));
});
test('N6.1 real timing contract requires three substantial paragraphs and both period rulers',()=>{
 const r={...reader,chapters:reader.chapters.map(c=>c.id==='timing'?{...c,details:{...c.details,paragraphs:['Major date.','Minor date.','Major placement.','Minor placement.','Their relationship.']}}:c)};
 const b=buildN6Brief(r),t=b.chapters.find(c=>c.id==='timing');
 assert.equal(t.minWords,85);assert.equal(t.minParagraphs,3);assert.equal(t.required.length,5);
 assert.equal(inspectN6Response(JSON.stringify(output()),r,b).reason,'chapter_shape');
});

test('N6.1 compact backup preserves every evidence and required ID while removing redundant prose',()=>{
 const compact=JSON.parse(n6ProviderPayload(brief,true));
 for(let i=0;i<brief.chapters.length;i++){
  assert.deepEqual(compact.chapters[i].required,brief.chapters[i].required);
  assert.deepEqual(compact.chapters[i].evidence,brief.chapters[i].evidence);
  assert.equal(compact.chapters[i].paragraphs,undefined);
 }
 assert.equal(n6ProviderPayload(brief,true),n6ProviderPayload(brief,false));
 assert.doesNotMatch(n6ProviderPayload(brief,false),/Original lead|Original paragraph|styleExample/);
});
test('N6.1 substantive timing output is accepted only with both period facts and their relationship',()=>{
 const r={...reader,chapters:reader.chapters.map(c=>c.id==='timing'?{...c,details:{...c.details,paragraphs:['Major date.','Minor date.','Major placement.','Minor placement.','Their relationship.']}}:c)};
 const b=buildN6Brief(r),x=output(),t=x.chapters.find(c=>c.id==='timing');
 t.paragraphs=[
  {text:'The longer stage is a chance to examine the responsibilities you have accepted over time and to distinguish sustainable commitments from those that repeatedly pull attention away from your priorities.',evidenceIds:['timing.0','timing.2']},
  {text:'The shorter stage brings the immediate question of how you respond to changing needs, especially when your normal routine no longer offers enough room to think through your own choices.',evidenceIds:['timing.1','timing.3']},
  {text:'Rather than treating either theme as a fixed outcome, consider the tension between the two and choose one concrete commitment that leaves sufficient time for reflection and careful communication.',evidenceIds:['timing.4']}
 ];
 assert.ok(parseN6Response(JSON.stringify(x),r,b));
 t.paragraphs[2].evidenceIds=['timing.3'];
 assert.equal(inspectN6Response(JSON.stringify(x),r,b).reason,'missing_required_evidence');
});

test('N6.2 Gemini 503 falls back to Groq JSON object mode and preserves the full local validator',async()=>{
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 const {calculateChart}=await import('../packages/jyotish-core/src/index.ts');
 const chart=calculateChart({date:'2000-01-01',time:'12:00',timeZone:'UTC',latitude:0,longitude:0},{ayanamsa:23.8,ascendant:100,julianDay:2451545,backend:'synthetic',positions:['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'].map((name,i)=>({name,longitude:[335,72,345,350,255,15,332,120,300][i],speed:1}))});
 const calls=[],events=[];
 const response=(x=output())=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(x)}}]}));
 const opts={reader10:reader,order:['gemini','groq'],keys:{gemini:'fake',groq:'fake'},freeConfirmed:{gemini:true,groq:true},limit:()=>true,onDiagnostic:x=>events.push(x),fetcher:async(url,req)=>{
  const b=JSON.parse(req.body);calls.push(b);
  if(String(url).includes('googleapis'))return new Response('{}',{status:503});
  assert.deepEqual(b.response_format,{type:'json_object'});
  assert.doesNotMatch(JSON.stringify(b),/2000-01-01|latitude|longitude/);
  return response();
 }};
 const ok=await generateDirectJyotish(chart,'en','2026-11-26',opts);
 assert.equal(calls.length,2);assert.equal(ok.result?.provider,'groq');assert.equal(ok.result.reader10.chapters.length,8);
 assert.ok(events.some(x=>x.provider==='gemini'&&x.httpStatus===503));
 calls.length=0;events.length=0;
 let n=0;const recovered=await generateDirectJyotish(chart,'en','2026-11-26',{...opts,order:['groq'],fetcher:async(_url,req)=>{
  const b=JSON.parse(req.body);calls.push(b);n++;
  if(n===1)return new Response(JSON.stringify({error:{code:'json_validate_failed',message:'Failed to generate JSON',failed_generation:'PRIVATE_DO_NOT_LOG'}}),{status:400});
  assert.equal(b.response_format,undefined);assert.match(b.messages[0].content,/groq_json_generation_failed/);return response();
 }});
 assert.equal(calls.length,2);assert.equal(recovered.result?.provider,'groq');
 assert.ok(events.some(x=>x.reason==='groq_json_generation_failed'));assert.doesNotMatch(JSON.stringify(events),/PRIVATE_DO_NOT_LOG|Failed to generate JSON/);
 for(const status of [400,429,401,503]){
  n=0;const rejected=await generateDirectJyotish(chart,'en','2026-11-26',{...opts,order:['groq'],fetcher:async()=>{n++;return new Response(JSON.stringify({error:{code:'arbitrary_secret',message:'PRIVATE_DO_NOT_LOG'}}),{status});}});
  assert.equal(n,1);assert.equal(rejected.result,null);
 }
 n=0;const malformed=await generateDirectJyotish(chart,'en','2026-11-26',{...opts,order:['groq'],fetcher:async()=>{n++;const x=output();x.chapters[0].paragraphs[0].evidenceIds=['invented'];return response(x);}});
 assert.equal(n,2);assert.equal(malformed.result,null);
});

test('N6.2 normalizes harmless prose typography without dropping technical claims',()=>{
 const x=output(),p=x.chapters[0].paragraphs[0];
 const original=p.text;
 p.text=' \n '+original.replace(/\.$/,'')+' \t ';
 assert.equal(parseN6Response(JSON.stringify(x),reader,brief).chapters[0].paragraphs[0],original);
 for(const [suffix,reason] of [[' D9.','plain_digits'],[' <b>bold</b>.','plain_markup'],[' Neptune.','plain_unsupported_planet'],[' unfinished,','plain_ending']]){
  p.text=original+suffix;
  const checked=inspectN6Response(JSON.stringify(x),reader,brief);
  assert.equal(checked.reason,reason);assert.equal(checked.chapter,'self');
 }
});
test('N6.2 repairs only failed chapters and revalidates the complete document',()=>{
 const x=output();x.chapters[1].paragraphs[0].text+=' D9.';
 const plan=planN6Repair(JSON.stringify(x),reader,brief);
 assert.deepEqual(plan.ids,['money']);assert.deepEqual(plan.issues,['money:plain_digits']);
 assert.equal(plan.brief.chapters.length,1);
 const repaired=mergeN6Repair(JSON.stringify({chapters:[output().chapters[1]]}),plan);
 assert.deepEqual(JSON.parse(repaired),output());
 assert.ok(parseN6Response(repaired,reader,brief));
 assert.equal(mergeN6Repair(JSON.stringify({chapters:[output().chapters[0]]}),plan),null);
 x.chapters[2].paragraphs[0].evidenceIds=['invented'];
 const combined=planN6Repair(JSON.stringify(x),reader,brief);assert.deepEqual(combined.ids,['money','work']);
 assert.equal(parseN6Response(JSON.stringify(x),reader,brief),null);
});
test('N6.2 Groq content repair sends only failed chapters, counts calls, and never accepts a bad repair',async()=>{
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 const {calculateChart}=await import('../packages/jyotish-core/src/index.ts');
 const chart=calculateChart({date:'2000-01-01',time:'12:00',timeZone:'UTC',latitude:0,longitude:0},{ayanamsa:23.8,ascendant:100,julianDay:2451545,backend:'synthetic',positions:['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'].map((name,i)=>({name,longitude:[335,72,345,350,255,15,332,120,300][i],speed:1}))});
 let calls=0,permits=0;const events=[];
 const x=output();x.chapters[1].paragraphs[0].text+=' D9. PRIVATE_REJECTED_TEXT.';
 const opts={reader10:reader,order:['groq'],keys:{groq:'fake'},freeConfirmed:{groq:true},limit:()=>{permits++;return true;},onDiagnostic:d=>events.push(d),fetcher:async(_url,req)=>{
  calls++;const b=JSON.parse(req.body);
  if(calls===2){assert.match(b.messages[0].content,/money:plain_unknown_division/);assert.match(b.messages[1].content,/only the requested replacement chapters/);assert.deepEqual(b.response_format,{type:'json_object'});assert.doesNotMatch(JSON.stringify(b),/PRIVATE_REJECTED_TEXT/);assert.equal(JSON.parse(b.messages[1].content.split('facts:\n')[1]).chapters.length,1);}
  return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(calls===1?x:{chapters:[output().chapters[1]]})}}]}));
 }};
 const accepted=await generateDirectJyotish(chart,'en','2026-11-26',opts);
 assert.equal(calls,2);assert.equal(permits,2);assert.equal(accepted.result?.provider,'groq');
 assert.ok(events.some(d=>d.reason==='n6_plain_unknown_division_money'));assert.ok(events.some(d=>d.reason==='n6_repaired_complete'));
 calls=0;const rejected=await generateDirectJyotish(chart,'en','2026-11-26',{...opts,fetcher:async()=>{calls++;return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(calls===1?x:{chapters:[x.chapters[1]]})}}]}));}});
 assert.equal(calls,2);assert.equal(rejected.result,null);
});

test('N6.2 V3 repairs more than three chapters, mixed format/evidence faults and cross-chapter duplicates without accepting unsafe prose',()=>{
 const x=output();
 x.chapters[1].paragraphs[0].text+=' D2.';
 x.chapters[2].paragraphs[0].evidenceIds=['invented'];
 x.chapters[3].paragraphs[0].text+=' Neptune.';
 x.chapters[4].paragraphs[0].text=x.chapters[0].paragraphs[0].text;
 x.chapters[5].paragraphs[0].text+=' D20.';
 assert.equal(parseN6Response(JSON.stringify(x),reader,brief),null);
 const plan=planN6Repair(JSON.stringify(x),reader,brief);
 assert.deepEqual(plan.ids,['money','work','love','home','path']);
 const replacement={chapters:output().chapters.filter(c=>plan.ids.includes(c.id))};
 const merged=mergeN6Repair(JSON.stringify(replacement),plan);
 assert.deepEqual(JSON.parse(merged),output());
 assert.ok(parseN6Response(merged,reader,brief));
 replacement.chapters[1].paragraphs[0].evidenceIds=['invented'];
 assert.equal(parseN6Response(mergeN6Repair(JSON.stringify(replacement),plan),reader,brief),null);
});

test('N6.3 rejects a near-verbatim reflow of classic prose even with valid evidence IDs',()=>{
 const x=output();
 const r={...reader,chapters:reader.chapters.map(c=>c.id==='money'?{...c,lead:x.chapters[1].lead,paragraphs:x.chapters[1].paragraphs.map(p=>p.text)}:c)};
 const b=buildN6Brief(r);
 x.chapters[1].paragraphs[0].text+=' This can be worth considering.';
 const checked=inspectN6Response(JSON.stringify(x),r,b);
 assert.equal(checked.reason,'near_copy');assert.equal(checked.chapter,'money');
 assert.deepEqual(planN6Repair(JSON.stringify(x),r,b).ids,['money']);
});

test('N6.3 removes local copy anchors and keeps all required IDs available in provider input',()=>{
 const b=buildN6Brief(reader);
 for(const compact of [true,false]){
  const payload=JSON.parse(n6ProviderPayload(b,compact));
  for(const chapter of payload.chapters){
   assert.equal(chapter.lead,undefined);assert.equal(chapter.paragraphs,undefined);assert.equal(chapter.styleExample,undefined);
   const allowed=new Set([...chapter.evidence,...payload.context].map(e=>e.id));
   assert.ok(chapter.required.every(id=>allowed.has(id)));
  }
 }
});

test('N631 Groq reflows paragraph counts without losing words or evidence; full validation remains mandatory',async()=>{
 const {reflowGroqN6}=await import('../apps/api/src/direct-jyotish.ts');
 const x=output(),c=x.chapters[0],before=c.paragraphs.map(p=>p.text).join(' ');
 const ids=c.paragraphs.flatMap(p=>p.evidenceIds);
 c.paragraphs=[{text:before,evidenceIds:ids}];
 const raw=JSON.stringify(x),fixed=reflowGroqN6(raw,brief),y=JSON.parse(fixed);
 assert.equal(y.chapters[0].paragraphs.length,2);
 assert.equal(y.chapters[0].paragraphs.map(p=>p.text).join(' '),before);
 assert.deepEqual([...new Set(y.chapters[0].paragraphs.flatMap(p=>p.evidenceIds))],ids);
 assert.ok(parseN6Response(fixed,reader,brief));
 const bad=structuredClone(x);bad.chapters[0].paragraphs[0].evidenceIds=['invented'];assert.equal(parseN6Response(reflowGroqN6(JSON.stringify(bad),brief),reader,brief),null);
 const digit=structuredClone(x);digit.chapters[0].paragraphs[0].text+=' D9.';assert.equal(parseN6Response(reflowGroqN6(JSON.stringify(digit),brief),reader,brief),null);
 const zero=structuredClone(x);zero.chapters[0].paragraphs=[];assert.equal(reflowGroqN6(JSON.stringify(zero),brief),JSON.stringify(zero));
 const many=output();many.chapters[0].paragraphs=Array.from({length:4},(_,i)=>({text:['A distinct first sentence explains a useful theme.','Another sentence offers a different practical perspective.','The next sentence connects responsibility with everyday choices.','The final sentence acknowledges competing influences without promising outcomes.'][i],evidenceIds:[ids[i%ids.length]]}));
 const merged=JSON.parse(reflowGroqN6(JSON.stringify(many),brief));
 assert.equal(merged.chapters[0].paragraphs.length,3);
 assert.equal(merged.chapters[0].paragraphs.map(p=>p.text).join(' '),many.chapters[0].paragraphs.map(p=>p.text).join(' '));
 assert.ok(parseN6Response(JSON.stringify(merged),reader,brief));
});

test('N631 Groq accepts evidence-backed chart labels and ordinary numbers, rejects unknown divisions, D60 and precision claims',()=>{
 const x=output(),b={...brief,chapters:brief.chapters.map(c=>c.id==='money'?{...c,evidence:[{...c.evidence[0],text:'D1 house 2 and D2 Hora.'},c.evidence[1]]}:c)};
 const p=x.chapters[1].paragraphs[0],original=p.text;
 p.text=original+' D2 refines the 2nd house theme.';
 assert.ok(inspectN6Response(JSON.stringify(x),reader,b,false,true).reader);
 assert.equal(inspectN6Response(JSON.stringify(x),reader,b).reason,'plain_digits');
 for(const suffix of [' D99.',' D60.',' Шаштіамша.']){
  p.text=original+suffix;assert.equal(inspectN6Response(JSON.stringify(x),reader,b,false,true).reason,'plain_unknown_division');
 }
 for(const suffix of [' 2026-11-27.',' 50%.',' 20°.', ' $500.']){
  p.text=original+suffix;assert.equal(inspectN6Response(JSON.stringify(x),reader,b,false,true).reason,'plain_numeric_claim');
 }
 p.text=original+' D2 refines the 2nd house theme.';p.evidenceIds=['invented'];
 assert.equal(inspectN6Response(JSON.stringify(x),reader,b,false,true).reason,'unknown_evidence');
});

test('N631 Groq avoids a corrective call that cannot fit the upstream token budget',async()=>{
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 const {calculateChart}=await import('../packages/jyotish-core/src/index.ts');
 const chart=calculateChart({date:'2000-01-01',time:'12:00',timeZone:'UTC',latitude:0,longitude:0},{ayanamsa:23.8,ascendant:100,julianDay:2451545,backend:'synthetic',positions:['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'].map((name,i)=>({name,longitude:[335,72,345,350,255,15,332,120,300][i],speed:1}))});
 let calls=0;const events=[],x=output();x.chapters[1].paragraphs[0].text+=' D99.';
 const result=await generateDirectJyotish(chart,'en','2026-11-26',{reader10:reader,order:['groq'],keys:{groq:'fake'},freeConfirmed:{groq:true},limit:()=>true,onDiagnostic:d=>events.push(d),fetcher:async()=>{
  calls++;return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(x)}}]}),{headers:{'x-ratelimit-remaining-tokens':'50'}});
 }});
 assert.equal(calls,1);assert.equal(result.reason,'rate_limited');assert.equal(result.result,null);
 assert.ok(events.some(d=>d.reason==='groq_repair_budget_insufficient'));
});

test('N631 source packets require an actual chapter-local model citation; no fabricated evidence',async()=>{
 const {packGroqN6,expandGroqPackets}=await import('../apps/api/src/reader-n6.ts');
 const b={...brief,context:[{id:'shared.cluster9',text:'D1 related concentration.'}],chapters:brief.chapters.map(c=>c.id==='self'?{...c,required:[...c.required,'shared.cluster9']}:c)};
 const p=packGroqN6(b);
 assert.deepEqual(p.brief.chapters[0].required,['self.core']);
 assert.match(p.brief.chapters[0].evidence[0].text,/First source fact.*Second source fact.*D1 related concentration/);
 const x=output();
 assert.equal(inspectN6Response(expandGroqPackets(JSON.stringify(x),p.packets),reader,b).reason,'missing_required_evidence');
 x.chapters[0].paragraphs[0].evidenceIds=['self.core'];
 assert.ok(inspectN6Response(expandGroqPackets(JSON.stringify(x),p.packets),reader,b).reader);
 x.chapters[1].paragraphs[0].evidenceIds=['self.core'];
 assert.equal(inspectN6Response(expandGroqPackets(JSON.stringify(x),p.packets),reader,b).reason,'unknown_evidence');
 x.chapters[1].paragraphs[0].evidenceIds=['invented'];
 assert.equal(inspectN6Response(expandGroqPackets(JSON.stringify(x),p.packets),reader,b).reason,'unknown_evidence');
 const r=packGroqN6({...b,chapters:[b.chapters[0]]},true);
 assert.equal(r.brief.context.length,0);
 assert.match(r.brief.chapters[0].evidence[0].text,/D1 related concentration/);
});
test('N631 token reset durations are parsed strictly and bounded',async()=>{
 const {parseGroqTokenReset}=await import('../apps/api/src/direct-jyotish.ts');
 assert.equal(parseGroqTokenReset('7.66s'),7660);
 assert.equal(parseGroqTokenReset('1m0.5s'),60500);
 for(const value of [null,'','nonsense','2m59.56s','-1s','1.0','9999999999m'])assert.equal(parseGroqTokenReset(value),null);
});

test('N631 incident: 400 JSON generation, 3489 tokens, 33.832s reset; admitted full request recovers once, no quota bypass',async()=>{
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 const {calculateChart}=await import('../packages/jyotish-core/src/index.ts');
 const chart=calculateChart({date:'2000-01-01',time:'12:00',timeZone:'UTC',latitude:0,longitude:0},{ayanamsa:23.8,ascendant:100,julianDay:2451545,backend:'synthetic',positions:['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'].map((name,i)=>({name,longitude:[335,72,345,350,255,15,332,120,300][i],speed:1}))});
 const calls=[],waits=[],events=[];
 const headers={'x-ratelimit-limit-tokens':'8000','x-ratelimit-remaining-tokens':'3489','x-ratelimit-reset-tokens':'33.832s','x-ratelimit-remaining-requests':'999'};
 const result=await generateDirectJyotish(chart,'en','2026-11-26',{reader10:reader,order:['groq'],keys:{groq:'fake'},freeConfirmed:{groq:true},limit:()=>true,onDiagnostic:d=>events.push(d),groqTestWait:async ms=>{waits.push(ms);},fetcher:async(_url,req)=>{
  const body=JSON.parse(req.body);calls.push(body);
  if(calls.length===1){assert.deepEqual(body.response_format,{type:'json_object'});return new Response(JSON.stringify({error:{code:'json_validate_failed',message:'Failed to generate JSON'}}),{status:400,headers});}
  assert.equal(body.response_format,undefined);assert.equal(body.messages[1].content,calls[0].messages[1].content);
  assert.equal(body.max_completion_tokens,calls[0].max_completion_tokens);
  return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(output())}}]}));
 }});
 assert.equal(calls.length,2);assert.equal(waits.length,1);assert.ok(waits[0]>=33000&&waits[0]<=35332);
 assert.ok(events.some(e=>e.reason==='groq_json_generation_failed'&&e.httpStatus===400));
 assert.equal(result.result?.provider,'groq');
 // A real upstream 429 still never triggers a second request.
 let count=0;
 const blocked=await generateDirectJyotish(chart,'en','2026-11-26',{reader10:reader,order:['groq'],keys:{groq:'fake'},freeConfirmed:{groq:true},limit:()=>true,fetcher:async()=>{count++;return new Response('{}',{status:429,headers});}});
 assert.equal(count,1);assert.equal(blocked.reason,'rate_limited');assert.equal(blocked.result,null);
});

test('N64 review is advisory, records specific missing contrasts and generic praise without triggering generation',async()=>{
 const {reviewN64Report}=await import('../apps/api/src/reader-n6.ts');
 const b={...brief,context:[{id:'shared.lagnaChain',text:'Mercury debilitated.'}],chapters:brief.chapters.map(c=>c.id==='work'?{...c,evidence:[...c.evidence,{id:'work.v24',text:'D24 dignity contrast.'}]}:c)};
 const x=output();x.chapters[0].paragraphs[0].text+=' You can overcome any challenge.';
 const r=inspectN6Response(JSON.stringify(x),reader,b);
 assert.ok(r.reader);
 const flags=reviewN64Report(r.reader,b);
 assert.ok(flags.includes('self_dispositor_dignity_unmentioned'));assert.ok(flags.includes('work_contrast_unmentioned'));assert.ok(flags.includes('self_stock_phrase'));
});

test('N64 named D60 is rejected without eligible evidence in both presentation modes',()=>{
 const x=output();
 x.chapters[5].paragraphs[0].text+=' Shashtiamsha shows this.';
 for(const groq of [false,true])assert.equal(inspectN6Response(JSON.stringify(x),reader,brief,false,groq).reason,'plain_unknown_division');
});

test('N641 repair requires exact unique requested IDs and preserves final validation',async()=>{
 const {inspectN6RepairResponse,n6OutputContract}=await import('../apps/api/src/reader-n6.ts');
 const x=output();
 x.chapters[1].paragraphs[0].text+=' D99.';
 x.chapters[4].paragraphs[0].evidenceIds=['invented'];
 const plan=planN6Repair(JSON.stringify(x),reader,brief);
 assert.deepEqual(plan.ids,['money','home']);
 const replacement=output().chapters.filter(c=>plan.ids.includes(c.id)).reverse();
 const repaired=inspectN6RepairResponse(JSON.stringify({chapters:replacement}),plan);
 assert.equal(repaired.reason,'ok');
 assert.deepEqual(JSON.parse(repaired.merged),output());
 assert.ok(parseN6Response(repaired.merged,reader,brief));
 assert.equal(inspectN6RepairResponse('{',plan).reason,'json_syntax');
 assert.equal(inspectN6RepairResponse(JSON.stringify(output()),plan).reason,'chapter_count');
 assert.equal(inspectN6RepairResponse(JSON.stringify({chapters:[replacement[0],replacement[0]]}),plan).reason,'chapter_ids');
 assert.equal(inspectN6RepairResponse(JSON.stringify({chapters:[replacement[0],output().chapters[0]]}),plan).reason,'chapter_ids');
 replacement[0].paragraphs[0].evidenceIds=['invented'];
 assert.equal(parseN6Response(mergeN6Repair(JSON.stringify({chapters:replacement}),plan),reader,brief),null);
 const prompt=n6OutputContract(plan.brief);
 assert.match(prompt,/exactly 2 chapter objects in this order: money, home/);
 assert.match(prompt,/Do not mention D60/);
 const withD60={...brief,chapters:brief.chapters.map(c=>c.id==='path'?{...c,evidence:[...c.evidence,{id:'path.v60',text:'D60 conditional sign comparison.'}]}:c)};
 assert.match(n6OutputContract(withD60),/Only path may discuss/);
});

async function n641SyntheticChart(){
 const {calculateChart}=await import('../packages/jyotish-core/src/index.ts');
 return calculateChart({date:'2000-01-01',time:'12:00',timeZone:'UTC',latitude:0,longitude:0},{ayanamsa:23.8,ascendant:100,julianDay:2451545,backend:'synthetic',positions:['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'].map((name,i)=>({name,longitude:[335,72,345,350,255,15,332,120,300][i],speed:1}))});
}
test('N641 Gemini missing mandatory timing evidence recovers using an explicit cited packet',async()=>{
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 const chart=await n641SyntheticChart();
 const r={...reader,chapters:reader.chapters.map(c=>c.id==='timing'?{...c,details:{...c.details,paragraphs:['Major period.','Minor period.','Major placement.','Minor placement.','Their relationship.']}}:c)};
 const x=output(),t=x.chapters.find(c=>c.id==='timing');
 t.paragraphs=[
  {text:'The longer stage is a chance to examine the responsibilities you have accepted over time and to distinguish sustainable commitments from those that repeatedly pull attention away from your priorities.',evidenceIds:['timing.0','timing.2']},
  {text:'The shorter stage brings the immediate question of how you respond to changing needs, especially when your normal routine no longer offers enough room to think through your own choices.',evidenceIds:['timing.1','timing.3']},
  {text:'Rather than treating either theme as a fixed outcome, consider the tension between the two and choose one concrete commitment that leaves sufficient time for reflection and careful communication.',evidenceIds:['timing.3']}
 ];
 let calls=0;const events=[];
 const result=await generateDirectJyotish(chart,'en','2026-11-26',{reader10:r,order:['gemini'],keys:{gemini:'fake'},freeConfirmed:{gemini:true},limit:()=>true,onDiagnostic:d=>events.push(d),fetcher:async(_url,req)=>{
  calls++;const body=JSON.parse(req.body),p=JSON.parse(body.messages[1].content.split('facts:\n')[1]);
  const timing=p.chapters.find(c=>c.id==='timing');
  assert.deepEqual(timing.required,['timing.core']);
  assert.match(timing.evidence.find(e=>e.id==='timing.core').text,/Major period.*Minor period.*Their relationship/);
  if(calls===2){
   assert.equal(p.chapters.length,1);
   assert.match(body.messages[0].content,/exactly 1 chapter objects in this order: timing/);
  }
  const fixed=structuredClone(t);
  fixed.paragraphs.forEach(row=>{row.evidenceIds=['timing.core'];});
  return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(calls===1?x:{chapters:[fixed]})}}]}));
 }});
 assert.equal(calls,2);
 assert.equal(result.result?.provider,'gemini');
 assert.ok(events.some(d=>d.reason==='n6_missing_required_evidence_timing'));
 assert.ok(events.some(d=>d.reason==='n6_repaired_complete'));
 assert.ok(result.result.reader10.chapters.find(c=>c.id==='timing').evidenceIds.flat().includes('timing.4'));
});
test('N641 Groq all-chapter numeric rejection uses one full regeneration and still rejects unsafe prose',async()=>{
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 const chart=await n641SyntheticChart();
 const bad=output();for(const c of bad.chapters)c.paragraphs[0].text+=' '+c.id+'.0.';
 for(const unsafe of [false,true]){
  let calls=0,permits=0;const events=[];
  const result=await generateDirectJyotish(chart,'en','2026-11-26',{reader10:reader,order:['groq'],keys:{groq:'fake'},freeConfirmed:{groq:true},limit:()=>{permits++;return true;},onDiagnostic:d=>events.push(d),fetcher:async(_url,req)=>{
   calls++;const body=JSON.parse(req.body);
   if(calls===2){
    assert.match(body.messages[0].content,/Regenerate the complete consultation/);
    assert.doesNotMatch(body.messages[0].content,/Return only replacement chapters/);
    assert.match(body.messages[1].content,/requested full consultation/);
    assert.equal(body.max_completion_tokens,3400);
    assert.equal(JSON.parse(body.messages[1].content.split('facts:\n')[1]).chapters.length,8);
   }
   const replacement=output();replacement.chapters.reverse();
   if(unsafe)replacement.chapters[0].paragraphs[0].text+=' 50%.';
   return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(calls===1?bad:replacement)}}]}));
  }});
  assert.equal(calls,2);assert.equal(permits,2);
  assert.ok(events.some(d=>d.reason==='n6_repair_self_money_work_love_home_path_timing_summary'));
  if(unsafe)assert.equal(result.result,null);
  else assert.equal(result.result?.provider,'groq');
 }
});


test('N65 literal claims distinguish chart scope, house, sign and dignity',async()=>{
 const {n65LiteralIssue,n65StyleFlags}=await import('../apps/api/src/reader-n65-quality.ts');
 const local={positions:{
  1:{Mars:{sign:12,house:9,dignity:'neutral'},Jupiter:{sign:9,house:6,dignity:'own'}},
  7:{Jupiter:{sign:2,house:1,dignity:'neutral'}},
  10:{Mars:{sign:10,house:6,dignity:'exalted'}}
 }};
 for(const text of ['Екзальтація Марса в десятому домі у відповідній карті підтверджує успіх.','Jupiter in the first house gives optimism.','Юпітер у першому домі свідчить про оптимізм.','Mars is exalted in the tenth house of D10.'])assert.equal(n65LiteralIssue(text,local),'semantic_house_mismatch',text);
 for(const text of ['Mars is in the sixth house of D10.','Марс у шостому домі професійної карти.','Юпітер у першому домі карти дітей.','Jupiter is in Sagittarius in the natal chart.','Марс у Рибах.','Jupiter is not in the first house.','Jupiter rules the ninth house.','Марс аспектує четвертий дім.','Mars in D1 and D10 suggests different conditions.'])assert.equal(n65LiteralIssue(text,local),null,text);
 assert.equal(n65LiteralIssue('Mars is in Leo in D10.',local),'semantic_sign_mismatch');
 assert.equal(n65LiteralIssue('Марс у падінні в професійній карті.',local),'semantic_dignity_mismatch');
 assert.equal(n65LiteralIssue('Mars forms a raja yoga.',local),'semantic_uncertified_yoga');
 assert.equal(n65LiteralIssue('Марс створює раджа-йогу.',local),'semantic_uncertified_yoga');
 assert.equal(n65LiteralIssue('Mars is in the first house of D60.',local),'semantic_d60_house');
 assert.equal(n65LiteralIssue('Юпітер у першому домі D2.',local),'semantic_hora_house');
 assert.deepEqual(n65StyleFlags('Унікальний час. Ланцюжок диспозиторів.'),['jargon','stock']);
});


const N65_EN=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
const N65_UK=['першому','другому','третьому','четвертому',"п’ятому",'шостому','сьомому','восьмому',"дев’ятому",'десятому','одинадцятому','дванадцятому'];
async function n65Chart(index,exact){
 const {calculateChart}=await import('../packages/jyotish-core/src/index.ts');
 const {makeN4RcPayload}=await import('../apps/api/src/n4-rc-contract.ts');
 const {makeN4D60Candidate}=await import('../apps/api/src/n4-d60-candidate.ts');
 const names=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
 const longitudes=[335.17,72.23,345.38,350.42,255.63,15.71,332.89,120.13,300.13];
 const raw=calculateChart({date:'2000-01-01',time:'12:00',timeZone:'UTC',latitude:0,longitude:0},
  {ayanamsa:23.8,ascendant:(38.8+index*30)%360,julianDay:2451545,backend:'synthetic',
  positions:names.map((name,i)=>({name,longitude:(longitudes[i]+index*13.19)%360,speed:1}))});
 const proof={version:'jyotish-integrity-v3',status:'verified_internal',digest:String(index+1).padStart(64,'0'),externalReferenceChecked:false,checks:['synthetic_unit_source']};
 return {...raw,verification:proof,n4:makeN4RcPayload(raw,proof),...(exact?{n4D60:makeN4D60Candidate(raw,proof)}:{})};
}
function n65MockDraft(chapters,lang){
 return {chapters:chapters.map(c=>{
  const n=c.id;
  const lead=lang==='uk'?'Окремий редакційний висновок для теми '+n+' розглядає різні способи дії.':'A separate editorial observation for '+n+' considers different ways to act.';
  const rows=lang==='uk'?[
   'У темі '+n+' корисно розрізняти ситуації, коли вам варто самостійно обміркувати рішення, і моменти, коли обговорення допомагає перевірити припущення перед наступним кроком. Це залишає місце для особистого вибору.',
   'Для теми '+n+' можна порівняти два підходи до однієї конкретної справи, записати очікуваний результат і потім зіставити його з реальним досвідом, не покладаючись лише на перше враження.',
   'Додатково в темі '+n+' зручно визначити, які зобов’язання потребують уваги тепер, а які можна відкласти до наступного етапу, залишаючи достатньо часу на відпочинок та оцінку зробленого.'
  ]:[
   'For '+n+', distinguish situations that reward independent consideration from those where discussing a decision helps to examine assumptions before taking action. This preserves room for individual choices without promising an outcome.',
   'In '+n+', compare two possible approaches to a specific task, write down the expected result and then examine what actually happened, rather than relying entirely on the first impression.',
   'A further step for '+n+' is to decide which commitments need attention now and which can wait until a later stage, allowing enough room for rest and a careful review of completed tasks.'
  ];
  return {id:n,lead,paragraphs:rows.slice(0,c.minParagraphs).map(text=>({text,evidenceIds:[...c.required]}))};
 })};
}
test('N65 matrix: twelve synthetic ascendants, both languages and both time precisions',async()=>{
 const {buildN6Reader,n65ProviderBrief,packGroqN6,expandGroqPackets,groqN6Payload}=await import('../apps/api/src/reader-n6.ts');
 const {n65LiteralIssue}=await import('../apps/api/src/reader-n65-quality.ts');
 const seen=new Set();let d60Count=0;
 for(let i=0;i<12;i++)for(const lang of ['uk','en'])for(const exact of [false,true]){
  const chart=await n65Chart(i,exact),asOf='2026-11-27';seen.add(chart.ascendant.sign);
  const r=buildN6Reader(chart,lang,asOf,exact);assert.ok(r);assert.equal(r.chapters.length,8);
  const b=buildN6Brief(r,chart,asOf),local=b.chapters[0].localQuality;assert.ok(local);
  const p=local.positions[1].Jupiter.house,wrong=p%12+1;
  const claim=h=>lang==='uk'?'Юпітер у '+N65_UK[h-1]+' домі.':'Jupiter is in the '+N65_EN[h-1]+' house.';
  assert.equal(n65LiteralIssue(claim(p),local),null);
  assert.equal(n65LiteralIssue(claim(wrong),local),'semantic_house_mismatch');
  const packed=packGroqN6(n65ProviderBrief(b)),payload=groqN6Payload(packed.brief);
  assert.doesNotMatch(payload,/localQuality|d60Note|path\.v60/);
  const raw=expandGroqPackets(JSON.stringify(n65MockDraft(packed.brief.chapters,lang)),packed.packets);
  const checked=inspectN6Response(raw,r,b,false,true);
  assert.ok(checked.reader,'valid mock '+i+' '+lang+' '+exact+' '+checked.reason);
  const path=checked.reader.chapters.find(c=>c.id==='path'),note=path.paragraphs.find(t=>/\(D60\):/.test(t));
  const eligible=b.chapters.find(c=>c.id==='path').evidence.some(e=>e.id==='path.v60')&&Boolean(local.d60Note);
  if(eligible){assert.ok(exact&&note);assert.deepEqual(path.evidenceIds.at(-1),['path.v60']);d60Count++;}
  else assert.equal(note,undefined);
  const bad=JSON.parse(raw);bad.chapters[0].paragraphs[0].text+=' '+claim(wrong);
  assert.equal(inspectN6Response(JSON.stringify(bad),r,b,false,true).reason,'semantic_house_mismatch');
 }
 assert.equal(seen.size,12);assert.ok(d60Count>0);
});


test('N65 provider adapter repairs one erroneous chapter with the existing two-call ceiling',async()=>{
 const {buildN6Reader}=await import('../apps/api/src/reader-n6.ts');
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 const chart=await n65Chart(2,true),asOf='2026-11-27',r=buildN6Reader(chart,'en',asOf,true),b=buildN6Brief(r,chart,asOf);
 const wrong=b.chapters[0].localQuality.positions[1].Mars.house%12+1;
 for(const provider of ['gemini','groq']){
  let calls=0,permits=0;const events=[];
  const result=await generateDirectJyotish(chart,'en',asOf,{reader10:r,order:[provider],keys:{[provider]:'fixture'},freeConfirmed:{[provider]:true},limit:()=>{permits++;return true;},onDiagnostic:d=>events.push(d),fetcher:async(_url,req)=>{
   calls++;const body=JSON.parse(req.body),payload=JSON.parse(body.messages[1].content.split('facts:\n')[1]);
   assert.match(body.messages[0].content,/complete beginner/);
   assert.doesNotMatch(JSON.stringify(payload),/localQuality|d60Note|path\.v60|latitude|longitude|2000-01-01/);
   const mock=n65MockDraft(payload.chapters,'en');
   if(calls===1)mock.chapters[2].paragraphs[0].text+=' Mars is in the '+N65_EN[wrong-1]+' house.';
   else assert.deepEqual(payload.chapters.map(c=>c.id),['work']);
   return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(mock)}}]}));
  }});
  assert.equal(calls,2);assert.equal(permits,2);assert.equal(result.result?.provider,provider);
  assert.ok(events.some(d=>d.reason==='n6_semantic_house_mismatch_work'));
  assert.ok(events.some(d=>d.reason==='n6_repaired_complete'));
 }
 const previous=process.env.GALAXIORA_N65_LEGACY;
 try{process.env.GALAXIORA_N65_LEGACY='1';assert.equal(buildN6Brief(r,chart,asOf).chapters[0].localQuality,undefined);}
 finally{if(previous===undefined)delete process.env.GALAXIORA_N65_LEGACY;else process.env.GALAXIORA_N65_LEGACY=previous;}
});


test('N651 Groq JSON failure then one bad house: automatic labelled local chapter, no third request',async()=>{
 const {buildN6Reader}=await import('../apps/api/src/reader-n6.ts');
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 const chart=await n65Chart(4,true),asOf='2026-11-27',r=buildN6Reader(chart,'en',asOf,true),b=buildN6Brief(r,chart,asOf);
 const wrong=b.chapters[0].localQuality.positions[1].Mars.house%12+1;
 const incorrect='Mars is in the '+N65_EN[wrong-1]+' house.';
 for(const extraFailure of [false,true]){
  let calls=0,permits=0;const events=[];
  const result=await generateDirectJyotish(chart,'en',asOf,{reader10:r,order:['groq'],keys:{groq:'fixture'},freeConfirmed:{groq:true},limit:()=>{permits++;return true;},onDiagnostic:d=>events.push(d),fetcher:async(_url,req)=>{
   calls++;const body=JSON.parse(req.body);
   if(calls===1){assert.deepEqual(body.response_format,{type:'json_object'});return new Response(JSON.stringify({error:{code:'json_validate_failed',message:'Failed to generate JSON'}}),{status:400});}
   assert.equal(body.response_format,undefined);
   const payload=JSON.parse(body.messages[1].content.split('facts:\n')[1]),mock=n65MockDraft(payload.chapters,'en');
   mock.chapters[2].paragraphs[0].text+=' '+incorrect;
   if(extraFailure)mock.chapters[3].paragraphs[0].evidenceIds=['invented'];
   return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(mock)}}]}));
  }});
  assert.equal(calls,2);assert.equal(permits,2);
  assert.ok(events.some(d=>d.reason==='groq_json_generation_failed'));
  assert.ok(events.some(d=>d.reason==='n6_semantic_house_mismatch_work'));
  if(extraFailure){assert.equal(result.result,null);continue;}
  assert.equal(result.result?.provider,'groq');
  const report=result.result.reader10;
  assert.equal(report.chapters.length,8);
  assert.deepEqual(report.chapters.filter(c=>c.lead.startsWith('Local Reader: ')).map(c=>c.id),['work']);
  assert.deepEqual(report.chapters[2].paragraphs,r.chapters[2].paragraphs);
  assert.ok(!result.result.text.includes(incorrect));
  assert.ok(events.some(d=>d.reason==='n65_local_chapter_recovered_work'));
 }
});

test('N651 local recovery validates every remaining chapter together and never salvages truncation or multiple bad chapters',async()=>{
 const {buildN6Reader,n65ProviderBrief,packGroqN6,expandGroqPackets,recoverN65SemanticChapter}=await import('../apps/api/src/reader-n6.ts');
 for(const lang of ['uk','en']){
  const chart=await n65Chart(7,true),asOf='2026-11-27',r=buildN6Reader(chart,lang,asOf,true),b=buildN6Brief(r,chart,asOf);
  const p=packGroqN6(n65ProviderBrief(b)),draft=JSON.parse(expandGroqPackets(JSON.stringify(n65MockDraft(p.brief.chapters,lang)),p.packets));
  const wrong=b.chapters[0].localQuality.positions[1].Jupiter.house%12+1;
  const claim=lang==='uk'?'Юпітер у '+N65_UK[wrong-1]+' домі.':'Jupiter is in the '+N65_EN[wrong-1]+' house.';
  draft.chapters[2].paragraphs[0].text+=' '+claim;
  const valid=recoverN65SemanticChapter(JSON.stringify(draft),r,b,true);
  assert.ok(valid);assert.equal(valid.id,'work');assert.equal(valid.reader.chapters.length,8);
  assert.equal(valid.reader.chapters[2].lead,(lang==='uk'?'Локальний Reader: ':'Local Reader: ')+r.chapters[2].lead);
  const duplicate=structuredClone(draft);duplicate.chapters[4].lead=duplicate.chapters[0].lead;
  assert.equal(recoverN65SemanticChapter(JSON.stringify(duplicate),r,b,true),null);
  const multiple=structuredClone(draft);multiple.chapters[4].paragraphs[0].text+=' '+claim;
  assert.equal(recoverN65SemanticChapter(JSON.stringify(multiple),r,b,true),null);
  assert.equal(recoverN65SemanticChapter('{',r,b,true),null);
  assert.equal(recoverN65SemanticChapter(JSON.stringify({chapters:draft.chapters.slice(0,7)}),r,b,true),null);
 }
});


test('N652 compact timing accepts meaningful shorter text; restores only timing after exhausted attempts',async()=>{
 const {buildN6Reader,n65ProviderBrief,packGroqN6,expandGroqPackets,recoverN65SemanticChapter}=await import('../apps/api/src/reader-n6.ts');
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 for(const lang of ['en','uk']){
  const chart=await n65Chart(4,lang==='en'),asOf='2026-11-29',r=buildN6Reader(chart,lang,asOf,lang==='en'),b=buildN6Brief(r,chart,asOf);
  const p=packGroqN6(n65ProviderBrief(b)),draft=n65MockDraft(p.brief.chapters,lang),timing=draft.chapters.find(c=>c.id==='timing');
  assert.equal(b.chapters.find(c=>c.id==='timing').minWords,50);
  const concise=lang==='en'?[
   'The longer cycle brings attention to commitments you can sustain, especially when competing responsibilities demand a choice.',
   'The shorter cycle asks you to consider personal needs alongside those obligations before deciding what deserves your attention.',
   'Choose one commitment this week and decide which smaller task can wait without disrupting it.'
  ]:[
   'Тривалий цикл привертає увагу до зобов’язань, які можна виконувати послідовно, навіть коли кілька справ одночасно потребують вашого часу.',
   'Коротший цикл пропонує зважати на власні потреби поруч із цими обов’язками, перш ніж визначати справді важливі завдання.',
   'Оберіть одну справу на найближчий тиждень і вирішіть, яке менше завдання можна відкласти без шкоди для неї.'
  ];
  timing.paragraphs.forEach((row,i)=>row.text=concise[i]);
  const expanded=expandGroqPackets(JSON.stringify(draft),p.packets);
  assert.ok(inspectN6Response(expanded,r,b,false,true).reader);
  const short=lang==='en'?['Review your responsibilities.','Consider your immediate needs.','Choose one manageable task.']:['Перегляньте свої обов’язки.','Зважайте на власні потреби.','Оберіть одне посильне завдання.'];
  timing.paragraphs.forEach((row,i)=>row.text=short[i]);
  const thin=expandGroqPackets(JSON.stringify(draft),p.packets);
  assert.equal(inspectN6Response(thin,r,b,false,true).reason,'thin_chapter');
  assert.equal(recoverN65SemanticChapter(thin,r,b,true)?.id,'timing');
  let calls=0;const events=[];
  const answer=await generateDirectJyotish(chart,lang,asOf,{reader10:r,order:['groq'],keys:{groq:'fixture'},freeConfirmed:{groq:true},limit:()=>true,onDiagnostic:d=>events.push(d),fetcher:async(_url,req)=>{
   calls++;const body=JSON.parse(req.body),payload=JSON.parse(body.messages[1].content.split('facts:\n')[1]);
   const mock=n65MockDraft(payload.chapters,lang);
   mock.chapters.find(c=>c.id==='timing').paragraphs.forEach((row,i)=>row.text=short[i]);
   return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(mock)}}]}));
  }});
  assert.equal(calls,2);assert.equal(answer.result?.reader10?.chapters.length,8);
  assert.ok(events.some(d=>d.reason==='n65_local_chapter_recovered_timing'));
 }
});

test('N652 Gemini transient 503 retries once with isolated provider, but yields to configured fallback',async()=>{
 const {buildN6Reader}=await import('../apps/api/src/reader-n6.ts');
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 const chart=await n65Chart(2,true),asOf='2026-11-29',r=buildN6Reader(chart,'en',asOf,true);
 for(const order of [['gemini'],['gemini','groq']]){
  let calls=0,permits=0;const events=[];
  const result=await generateDirectJyotish(chart,'en',asOf,{reader10:r,order,keys:{gemini:'fixture',groq:'fixture'},freeConfirmed:{gemini:true,groq:true},limit:()=>{permits++;return true;},onDiagnostic:d=>events.push(d),fetcher:async(_url,req)=>{
   calls++;if(calls===1)return new Response('{}',{status:503});
   const body=JSON.parse(req.body),p=JSON.parse(body.messages[1].content.split('facts:\n')[1]);
   return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(n65MockDraft(p.chapters,'en'))}}]}));
  }});
  assert.equal(calls,2);assert.equal(permits,2);assert.equal(result.result?.provider,order.at(-1));
  assert.equal(events.some(d=>d.reason==='n65_transient_503_retry'),order.length===1);
 }
 let calls=0;const unavailable=await generateDirectJyotish(chart,'en',asOf,{reader10:r,order:['gemini'],keys:{gemini:'fixture'},freeConfirmed:{gemini:true},limit:()=>true,fetcher:async()=>{calls++;return new Response('{}',{status:503});}});
 assert.equal(calls,2);assert.equal(unavailable.result,null);assert.equal(unavailable.reason,'provider_unavailable');
});


test('N66 exact-input D60: all nine bodies and lagna, fixed-source parity, tampering, approximate exclusion',async()=>{
 const {nominalD60,d60TechnicalRows,buildN66Insights}=await import('../apps/api/src/reader-n66-insights.ts');
 const {dignityOf,signLord,aspectedHouses}=await import('../apps/api/src/reader10-facts.ts');
 const {calculateVargaFromLongitudes}=await import('../packages/jyotish-core/src/vargas.ts');
 const distinct=new Set();
 for(let i=0;i<12;i++){
  const chart=await n65Chart(i,true),nominal=nominalD60(chart,true);
  assert.ok(nominal);assert.equal(nominal.scope,'nominal_entered_time');
  assert.equal(nominal.planets.length,9);
  distinct.add(chart.ascendant.sign);
  assert.equal(nominal.lagna,chart.n4D60.lagna.sign);
  assert.equal(nominalD60(chart,false),null);
  const expected=calculateVargaFromLongitudes(60,chart.ascendant.longitude,chart.d1.map(p=>({name:p.name,longitude:p.longitude,speed:p.retrograde?-1:1})));
  assert.equal(nominal.lagna,expected.lagna.vargaSign);
  for(const p of nominal.planets){
   const q=expected.planets.find(x=>x.name===p.name);
   assert.equal(p.sign,q.vargaSign);assert.equal(p.house,q.house);
   assert.equal(p.house,((p.sign-nominal.lagna+12)%12)+1);
   assert.equal(p.dignity,dignityOf(p.name,p.sign));
   if(p.name==='Rahu'||p.name==='Ketu'){assert.equal(p.dignity,'neutral');assert.deepEqual(aspectedHouses(p.name,p.house),[]);}
  }
  for(const lang of ['uk','en']){
   const rows=d60TechnicalRows(nominal,lang);
   assert.equal(rows.length,10);assert.ok(rows.every(x=>x.startsWith('D60')));
   assert.doesNotMatch(rows.join(' '),/undefined|null/);
   const full=buildN66Insights(chart,lang,'2026-11-29',true),approx=buildN66Insights(chart,lang,'2026-11-29',false);
   assert.equal(Object.keys(full.byArea).length,8);
   assert.ok(full.byArea.work.d60&&full.byArea.love.d60&&full.byArea.home.d60);
   assert.ok(full.byArea.work.text.includes('D60 nominal:'));
   assert.equal(approx.d60,null);
   assert.ok(Object.values(approx.byArea).every(x=>!x.d60&&!x.text.includes('D60 nominal:')));
   assert.match(full.byArea.work.text,/suitable types of tasks/);
   assert.match(full.byArea.money.text,/Savings \/ earnings \/ expenses/);
  }
  const d=chart.n4D60;
  for(const patch of [
   {sourceDigest:'f'.repeat(64)},{method:'unverified'},{continuousTimeStabilityCertified:true},{d60HouseInterpretationEligible:true},
   {lagna:{...d.lagna,sign:d.lagna.sign%12+1}},
   {planets:d.planets.slice(1)},
   {planets:d.planets.map((p,j)=>j? p:{...p,sign:p.sign%12+1,house:p.house%12+1})},
   {planets:d.planets.map((p,j)=>j? p:{...p,part:p.part%60+1})}
  ])assert.equal(nominalD60({...chart,n4D60:{...d,...patch}},true),null);
  assert.equal(nominalD60({...chart,n4D60:undefined},true),null);
 }
 assert.equal(distinct.size,12);
});

test('N66 bilingual source-bound insight packets across 48 scenarios, strict evidence, short payload and no legacy regression',async()=>{
 const {buildN6Reader,n65ProviderBrief,packGroqN6,expandGroqPackets,groqN6Payload,groqN6Brief}=await import('../apps/api/src/reader-n6.ts');
 const prev=process.env.GALAXIORA_N66_ENABLED;const asOf='2026-11-29',work=new Set(),home=new Set(),sizes=[];
 try{
  for(let i=0;i<12;i++)for(const lang of ['uk','en'])for(const exact of [false,true]){
   const chart=await n65Chart(i,true); // even approximate requests contain a nominal annex
   delete process.env.GALAXIORA_N66_ENABLED;
   const old=buildN6Brief(buildN6Reader(chart,lang,asOf,exact),chart,asOf);
   const oldBytes=Buffer.byteLength(groqN6Payload(packGroqN6(n65ProviderBrief(old)).brief),'utf8');
   process.env.GALAXIORA_N66_ENABLED='1';
   const reader=buildN6Reader(chart,lang,asOf,exact),brief=buildN6Brief(reader,chart,asOf);
   assert.equal(reader.chapters.length,8);
   for(const c of brief.chapters){assert.ok(c.insight);assert.ok(c.required.includes(c.id+'.insight'));assert.ok(c.evidence.some(e=>e.id===c.id+'.insight'));}
   const w=brief.chapters.find(c=>c.id==='work'),h=brief.chapters.find(c=>c.id==='home');
   work.add(w.insight.text);home.add(h.insight.text);
   const alt=groqN6Brief(brief,chart,asOf);
   const packed=packGroqN6(n65ProviderBrief(alt)),payload=groqN6Payload(packed.brief);
   assert.doesNotMatch(payload,/localQuality|d60Note|path\.v60|2000-01-01|latitude|longitude|sourceDigest/);
   assert.equal(payload.includes('D60 nominal:'),exact);
   sizes.push({i,lang,exact,old:oldBytes,current:Buffer.byteLength(payload,'utf8')});
   const path=reader.chapters.find(c=>c.id==='path');
   assert.equal(path.details.compact.some(t=>/^D60 \(/.test(t)),exact);
   const raw=expandGroqPackets(JSON.stringify(n65MockDraft(packed.brief.chapters,lang)),packed.packets);
   const check=inspectN6Response(raw,reader,brief,false,true);
   assert.ok(check.reader,'valid mock '+i+' '+lang+' '+exact+' '+check.reason);
   assert.equal(check.reader.chapters.length,8);
   assert.equal(check.reader.chapters.find(c=>c.id==='work').details.compact.some(t=>t.startsWith('D60:')),exact);
   const bad=JSON.parse(raw),badWork=bad.chapters.find(c=>c.id==='work');
   for(const p of badWork.paragraphs)p.evidenceIds=p.evidenceIds.filter(id=>id!=='work.insight');
   assert.equal(inspectN6Response(JSON.stringify(bad),reader,brief,false,true).reason,'missing_required_evidence');
  }
  assert.ok(work.size>=12);assert.ok(home.size>=12);
  assert.equal(sizes.length,48);
  console.log('N66_PACKET_MATRIX '+JSON.stringify(sizes));
  assert.deepEqual(sizes.filter(x=>x.current>x.old),[],'N66 packet exceeds N652 size');
 }finally{if(prev===undefined)delete process.env.GALAXIORA_N66_ENABLED;else process.env.GALAXIORA_N66_ENABLED=prev;}
});

test('N66 enabled adapters: both providers, exact and approximate, repair preserves insight source and bounded budget',async()=>{
 const {buildN6Reader}=await import('../apps/api/src/reader-n6.ts');
 const {generateDirectJyotish}=await import('../apps/api/src/direct-jyotish.ts');
 const prev=process.env.GALAXIORA_N66_ENABLED;process.env.GALAXIORA_N66_ENABLED='1';
 try{
  for(const provider of ['gemini','groq']){
   const lang=provider==='gemini'?'uk':'en',exact=provider==='groq',chart=await n65Chart(exact?5:2,true),asOf='2026-11-29',reader=buildN6Reader(chart,lang,asOf,exact),b=buildN6Brief(reader,chart,asOf);
   const wrong=b.chapters[0].localQuality.positions[1].Mars.house%12+1;
   let calls=0,permits=0;const events=[];
   const result=await generateDirectJyotish(chart,lang,asOf,{reader10:reader,order:[provider],keys:{[provider]:'fixture'},freeConfirmed:{[provider]:true},limit:()=>{permits++;return true;},onDiagnostic:d=>events.push(d),fetcher:async(_url,req)=>{
    calls++;const body=JSON.parse(req.body),p=JSON.parse(body.messages[1].content.split('facts:\n')[1]);
    assert.match(body.messages[0].content,/Personal Insight/);
    assert.equal(JSON.stringify(p).includes('D60 nominal:'),exact);
    assert.doesNotMatch(JSON.stringify(p),/localQuality|d60Note|path\.v60|latitude|longitude|2000-01-01/);
    const mock=n65MockDraft(p.chapters,lang);
    if(calls===1){mock.chapters[2].paragraphs[0].text+=' '+(lang==='uk'?'Марс у '+N65_UK[wrong-1]+' домі.':'Mars is in the '+N65_EN[wrong-1]+' house.');}
    else assert.deepEqual(p.chapters.map(c=>c.id),['work']);
    return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(mock)}}]}));
   }});
   assert.equal(calls,2);assert.equal(permits,2);assert.equal(result.result?.provider,provider);
   assert.ok(events.some(d=>d.reason==='n6_semantic_house_mismatch_work'));
   assert.ok(events.some(d=>d.reason==='n6_repaired_complete'));
   assert.equal(result.result.reader10.chapters.length,8);
  }
 }finally{if(prev===undefined)delete process.env.GALAXIORA_N66_ENABLED;else process.env.GALAXIORA_N66_ENABLED=prev;}
});
