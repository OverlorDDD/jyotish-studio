// Real Chromium regression for the shared route lifecycle; only loopback fixture traffic.
import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';
import {chromium} from '@playwright/test';import {installAcademyRoute} from './academy-browser-route.mjs';
test('real Chromium closes an active intercepted request without unhandled rejection', {timeout:45000},async()=>{
 const server=http.createServer((q,r)=>{const timer=setTimeout(()=>{if(!r.destroyed)r.end('fixture');},1000);r.on('close',()=>clearTimeout(timer));});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 let browser;const target='http://127.0.0.1:'+server.address().port,origin='https://academy-fixture.invalid';
 try{
  browser=await chromium.launch({headless:true});
  for(let i=0;i<3;i++){
   const context=await browser.newContext({serviceWorkers:'block'});
   let start;const started=new Promise(r=>start=r);
   // Only observe entry into the real Playwright fetch, never replace the request.
   const adapter={route:(pattern,handler)=>context.route(pattern,route=>handler({
    request:()=>route.request(),fetch:options=>{const p=route.fetch(options);start();return p;},
    fulfill:options=>route.fulfill(options),abort:reason=>route.abort(reason)
   })),close:()=>context.close()};
   const lifecycle=await installAcademyRoute(adapter,{origin,target});
   const page=await context.newPage();
   const request=page.evaluate(url=>fetch(url).catch(()=>{}),origin+'/slow').catch(()=>{});
   let timer;try{await Promise.race([started,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('ROUTE_DID_NOT_START')),10000);})]);}finally{clearTimeout(timer);}
   await lifecycle.close();await request;lifecycle.assertHealthy();
  }
 }finally{try{if(browser)await browser.close();}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}}
});
