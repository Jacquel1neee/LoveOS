/* global Request, Response, Buffer */
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const origin='https://loveos-2fs.pages.dev';
const subject='00000000-0000-4000-8000-000000000001';
const encode=(v)=>Buffer.from(JSON.stringify(v)).toString('base64url');
// Fake tokens only: the mock Auth server determines whether they are authorized.
const bearer='Bearer '+encode({alg:'HS256',typ:'JWT'})+'.'+encode({role:'authenticated',sub:subject})+'.fakeSignature';
const request=(body,token=bearer,site=origin)=>new Request('https://worker.invalid/chat',{method:'POST',headers:{Origin:site,Authorization:token,'Content-Type':'application/json'},body:JSON.stringify(body)});
const valid={locale:'en',consent:true,messages:[{role:'user',content:'Suggest a kind message'}]};
test('authorization, input, quota and bounded inference',async()=>{
 const orig=globalThis.fetch;let authCalls=0,quotaCalls=0,modelCalls=0;let reservation=true,authStatus=200,quotaStatus=200,authId=subject,anonymous=false,networkFailure=false;
 const env={DAILY_AI_ENABLED:'true',SUPABASE_ANON_KEY:'anon',AI:{run:async(model,body)=>{modelCalls++;assert.equal(body.max_tokens,384);assert.equal(body.messages[1].content,valid.messages[0].content);return {response:'Try saying thank you.'};}}};
 globalThis.fetch=async(url,opts)=>{
  assert.equal(opts.redirect,'manual');assert.equal(opts.headers.Authorization,bearer);assert.equal(opts.headers.apikey,'anon');
  if(url.endsWith('/auth/v1/user')) {authCalls++;assert.equal(opts.method,'GET');if(networkFailure)throw new Error('network');return Response.json({id:authId,is_anonymous:anonymous},{status:authStatus});}
  assert.match(url,/reserve_loveos_daily_ai$/);quotaCalls++;assert.equal(opts.method,'POST');return Response.json(reservation,{status:quotaStatus});
 };
 try{
  for(const bad of ['', 'Bearer not-a-jwt','Bearer invalid.invalid.invalid','Bearer '+encode({alg:'none'})+'.'+encode({role:'authenticated',sub:subject})+'.fake']) assert.equal((await worker.fetch(request(valid,bad),env)).status,401);
  assert.equal((await worker.fetch(request(valid,bearer,'https://evil.invalid'),env)).status,403);
  assert.equal((await worker.fetch(request(valid),{...env,DAILY_AI_ENABLED:'false'})).status,503);
  assert.equal((await worker.fetch(request({...valid,consent:false}),env)).status,400);
  assert.equal((await worker.fetch(request({...valid,messages:[{role:'system',content:'x'}]}),env)).status,400);
  assert.equal(authCalls,0);assert.equal(quotaCalls,0);assert.equal(modelCalls,0);
  for(const code of [400,401,403]){authStatus=code;assert.equal((await worker.fetch(request(valid),env)).status,401);}
  for(const code of [301,302,303,307,308]){authStatus=code;const blocked=await worker.fetch(request(valid),env);assert.equal(blocked.status,503);assert.equal((await blocked.json()).upstream_status,code);assert.equal(quotaCalls,0);assert.equal(modelCalls,0);}
  authStatus=503;let r=await worker.fetch(request(valid),env);assert.equal(r.status,503);assert.equal((await r.json()).error,'auth_unavailable');
  authStatus=200;networkFailure=true;assert.equal((await worker.fetch(request(valid),env)).status,503);networkFailure=false;
  authId='other';assert.equal((await worker.fetch(request(valid),env)).status,401);authId=subject;
  anonymous=true;assert.equal((await worker.fetch(request(valid),env)).status,401);anonymous=false;
  assert.equal(quotaCalls,0);assert.equal(modelCalls,0);
  quotaStatus=401;assert.equal((await worker.fetch(request(valid),env)).status,401);assert.equal(modelCalls,0);quotaStatus=200;
  for(const code of [301,302,303,307,308]){quotaStatus=code;const blocked=await worker.fetch(request(valid),env);assert.equal(blocked.status,503);assert.equal((await blocked.json()).upstream_status,code);assert.equal(modelCalls,0);}quotaStatus=200;
  reservation=false;assert.equal((await worker.fetch(request(valid),env)).status,429);assert.equal(modelCalls,0);
  reservation=true;r=await worker.fetch(request(valid),env);assert.equal(r.status,200);assert.equal((await r.json()).text,'Try saying thank you.');assert.equal(modelCalls,1);
 }finally{globalThis.fetch=orig;}
});
