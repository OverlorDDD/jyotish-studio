// Same isolated browser transport used by the private Academy acceptance suites.
import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';
import {chromium} from '@playwright/test';import {installAcademyRoute} from './academy-browser-route.mjs';
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
async function bounded(promise,stage,ms=10000){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(stage)),ms);})]);}finally{clearTimeout(timer);}}
test('real Chromium drains a confirmed active HTTP request before context close', {timeout:90000},async()=>{
 let active;
 const server=http.createServer((req,res)=>{
  if(req.url==='/slow'&&active){const item=active;item.arrived.resolve();item.release.promise.then(()=>{if(!res.destroyed){res.writeHead(200,{'content-type':'text/plain','access-control-allow-origin':'*'});res.end('fixture');item.responded=true;}});return;}
  res.writeHead(404);res.end();
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 let browser;const target='http://127.0.0.1:'+server.address().port,origin='https://galaxiora.com';
 try{
  browser=await chromium.launch({headless:true});
  for(let i=0;i<3;i++){
   const context=await browser.newContext({serviceWorkers:'block'});let closed=false;
   context.on('close',()=>{closed=true;});
   const lifecycle=await installAcademyRoute(context,{origin,target});
   const page=await context.newPage();
   try{
    active={arrived:deferred(),release:deferred(),responded:false};
    const request=page.evaluate(url=>fetch(url).catch(()=>{}),origin+'/slow').catch(()=>{});
    await bounded(active.arrived.promise,'FIXTURE_HTTP_REQUEST_NOT_RECEIVED');
    const shutdown=lifecycle.close();
    assert.equal(closed,false);active.release.resolve();
    await bounded(shutdown,'FIXTURE_DRAIN_NOT_COMPLETED',15000);await request;
    assert.equal(active.responded,true);assert.equal(closed,true);lifecycle.assertHealthy();
    console.log('PASS: REAL_HTTP_DRAIN_'+(i+1));
   }finally{active?.release.resolve();if(!closed)await context.close();}
  }
 }finally{active?.release.resolve();try{if(browser)await browser.close();}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}}
});
