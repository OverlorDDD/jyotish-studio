// Shared isolated Academy browser transport. Keep interception installed until context closes.
// Never suppress an active-test failure or an unrelated error during teardown.
const closedError=e=>e instanceof Error&&/^(?:route\.(?:fetch|fulfill|abort)|apiRequestContext\.fetch|browserContext\.close): (?:Target page, context or browser has been closed|Request context disposed\.?)(?:\n|$)/.test(e.message);
export async function installAcademyRoute(context,{origin,target}){
 const pending=new Set();let stopping=false,closing=false,closePromise,firstError;
 const record=e=>{firstError??=e instanceof Error?e:new Error('ACADEMY_ROUTE_FAILURE');};
 const handle=async route=>{
  try{
   if(stopping)return await route.abort('aborted');
   const req=route.request(),u=new URL(req.url());
   if(u.origin!==origin)return await route.abort('blockedbyclient');
   const h=await req.allHeaders();h.host=new URL(origin).host;delete h['content-length'];h['x-forwarded-host']=h.host;h['x-forwarded-proto']='https';
   if(stopping)return await route.abort('aborted');
   const response=await route.fetch({url:target+u.pathname+u.search,headers:h,maxRedirects:0,timeout:60000});
   if(stopping)return await route.abort('aborted');
   await route.fulfill({response});
  }catch(e){
   if(!(closing&&closedError(e)))record(e);
   // Resolve interception on failure without allowing network fallback.
   try{await route.abort('failed');}catch(abortError){if(!(closing&&closedError(abortError)))record(abortError);}
  }
 };
 await context.route('**/*',route=>{
  const task=handle(route);pending.add(task);
  return task.finally(()=>pending.delete(task));
 });
 const assertHealthy=()=>{if(firstError)throw firstError;};
 return {assertHealthy,close(){
  if(!closePromise){stopping=true;closePromise=(async()=>{
   // Drain the actual fetches while the request context is still alive.
   // New requests are aborted, and the isolated route remains installed.
   while(pending.size)await Promise.all([...pending]);
   closing=true;
   try{await context.close();}catch(e){record(e);}
   while(pending.size)await Promise.all([...pending]);
   assertHealthy();
  })();}
  return closePromise;
 }};
}
// Always attempt every cleanup. The caller emits the final PASS only after this resolves.
export async function finalizeAcademyBrowser({contexts,browser,db,users,primaryError}){
 const failures=primaryError?[primaryError]:[];
 const attempt=async fn=>{try{await fn();}catch(e){failures.push(e);}};
 for(const context of contexts)await attempt(()=>context.close());
 if(browser)await attempt(()=>browser.close());
 if(users.length)await attempt(()=>db.user.deleteMany({where:{id:{in:users}}}));
 await attempt(()=>db.$disconnect());
 if(failures.length===1)throw failures[0];
 if(failures.length>1)throw new AggregateError(failures,'ACADEMY_BROWSER_OR_CLEANUP_FAILURE');
}
