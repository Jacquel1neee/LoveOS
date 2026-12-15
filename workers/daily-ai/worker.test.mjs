/* global Request, Response */
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const origin='https://loveos-2fs.pages.dev';
const request=(body,token='Bearer a.b.c',site=origin)=>new Request('https://worker.invalid/chat',{method:'POST',headers:{Origin:site,Authorization:token,'Content-Type':'application/json'},body:JSON.stringify(body)});
const valid={locale:'en',consent:true,messages:[{role:'user',content:'Suggest a kind message'}]};
test('authorization, input, quota and bounded inference',async()=>{
 const orig=globalThis.fetch;let calls=0,modelCalls=0;let reservation=true;
 const env={DAILY_AI_ENABLED:'true',SUPABASE_ANON_KEY:'anon',AI:{run:async(model,body)=>{modelCalls++;assert.equal(body.max_tokens,384);assert.equal(body.messages[1].content,valid.messages[0].content);return {response:'Try saying thank you.'};}}};
 globalThis.fetch=async(url,opts)=>{calls++;assert.match(url,/reserve_loveos_daily_ai$/);assert.equal(opts.headers.Authorization,'Bearer a.b.c');return Response.json(reservation);};
 try{
  assert.equal((await worker.fetch(request(valid,'',origin),env)).status,401);
  assert.equal((await worker.fetch(request(valid,'Bearer a.b.c','https://evil.invalid'),env)).status,403);
  assert.equal((await worker.fetch(request(valid),{...env,DAILY_AI_ENABLED:'false'})).status,503);
  assert.equal((await worker.fetch(request({...valid,consent:false}),env)).status,400);
  assert.equal((await worker.fetch(request({...valid,messages:[{role:'system',content:'x'}]}),env)).status,400);
  assert.equal(calls,0);assert.equal(modelCalls,0);
  reservation=false;assert.equal((await worker.fetch(request(valid),env)).status,429);assert.equal(modelCalls,0);
  reservation=true;const r=await worker.fetch(request(valid),env);assert.equal(r.status,200);assert.equal((await r.json()).text,'Try saying thank you.');assert.equal(modelCalls,1);
  globalThis.fetch=async()=>new Response('',{status:401});assert.equal((await worker.fetch(request(valid),env)).status,401);assert.equal(modelCalls,1);
 }finally{globalThis.fetch=orig;}
});
