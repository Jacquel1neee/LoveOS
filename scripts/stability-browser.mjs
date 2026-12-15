import { chromium, webkit, devices } from '@playwright/test'
import ts from 'typescript'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { resolve, sep, extname } from 'node:path'
import assert from 'node:assert/strict'

// All browser requests are intercepted. Never contacts live Supabase or production.
const origin = 'https://loveos-2fs.pages.dev'
const dist = resolve('dist')
const scene = ts.transpileModule(readFileSync('src/features/play/petScene.ts','utf8'), {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText
const harness = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas{width:min(100%,390px);height:300px;display:block}</style><script type="module">
import {createPetScene} from '/__qa_scene.js';
window.runPetQA = async (kind) => {
 const canvas = document.createElement('canvas');document.body.append(canvas);
 const state={room:'kitchen',yaw:0,reaction:'idle',started:-1000000,accessory:true,rug:true,flowers:5,toy:true};
 let lost=false;const stop=createPetScene(canvas,kind,2,()=>state,()=>{lost=true});
 const gl=canvas.getContext('webgl');const original=gl.drawArrays.bind(gl);let draws=0;
 gl.drawArrays=(...args)=>{original(...args);draws++;};
 const rooms=['kitchen','bath','bedroom','playroom','wardrobe','living','garden','forest','beach'];const results=[];
 const raf=window.requestAnimationFrame.bind(window);
 try {for(const room of rooms){state.room=room;state.yaw+=.34;state.reaction=room==='bath'?'wash':room==='kitchen'?'feed':room==='bedroom'?'sleep':'play';state.started=performance.now();const start=draws;
  await new Promise((resolve,reject)=>{let tries=0;function frame(){if(draws>start){const pixels=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);const colors=new Set();for(let i=0;i<pixels.length;i+=4*53)colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);const error=gl.getError();if(error||lost||colors.size<20){reject(Error(room+' GL error '+error+' colors '+colors.size));return;}results.push({room,colors:colors.size});resolve();return;}if(++tries>120){reject(Error('No frame '+room));return;}raf(frame);}raf(frame);});
 }
 return results;
 }finally{stop();canvas.remove();}
};</script>`
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.ico':'image/x-icon'}
const routes=['/','/account/sign-in','/connect','/missions','/repair','/challenges','/inventory','/gifts','/rules','/deductions','/rewards','/wallet','/profile','/legal/privacy','/legal/terms','/legal/ai','/legal/retention']
for(const [engine,label,device] of [[chromium,'Chromium desktop',devices['Desktop Chrome']],[webkit,'WebKit iPhone emulation',devices['iPhone 13']]]){
 const browser=await engine.launch({headless:true,...(engine===chromium?{args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']}: {})})
 try {
  const context=await browser.newContext({...device,serviceWorkers:'block',reducedMotion:'reduce'})
  const failures=[]
  await context.route('**/*',async route=>{const url=new URL(route.request().url());if(url.origin!==origin){await route.abort();return;}if(url.pathname==='/__qa_scene.js'){await route.fulfill({contentType:'application/javascript',body:scene});return;}if(url.pathname==='/__petqa'){await route.fulfill({contentType:'text/html',body:harness});return;}let file=resolve(dist,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(dist+sep)&&file!==dist){await route.abort();return;}if(!existsSync(file)||!statSync(file).isFile()){if(url.pathname==='/favicon.ico'){await route.fulfill({status:204,body:''});return;}if(extname(url.pathname)){failures.push('Missing build asset '+url.pathname);await route.fulfill({status:404,body:'Not found'});return;}file=resolve(dist,'index.html');}await route.fulfill({path:file,contentType:mime[extname(file)]??'application/octet-stream'});})
  const page=await context.newPage();page.on('pageerror',error=>failures.push(error.message));
  for(const path of routes){await page.goto(origin+path);await page.locator('main h1').first().waitFor({state:'visible',timeout:15000});await page.waitForTimeout(100);assert(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth<=globalThis.innerWidth+2),label+' horizontal overflow '+path);assert.equal(failures.length,0,failures.join('\n'));}
  console.log('PASS '+label+': '+routes.length+' built routes, no uncaught exceptions or horizontal overflow.')
  for(const kind of ['cat','dog','rabbit','spirit']){await page.goto(origin+'/__petqa');await page.waitForFunction(()=>typeof globalThis.runPetQA==='function');const result=await page.evaluate(k=>Promise.race([globalThis.runPetQA(k),new Promise((_,reject)=>setTimeout(()=>reject(Error('WebGL test timeout')),30000))]),kind);assert.equal(result.length,9);assert.equal(failures.length,0,failures.join('\n'));console.log('PASS '+label+' '+kind+': 9 actual WebGL rooms with nonblank pixels, no GL errors.');}
  await context.close()
 }finally{await browser.close()}
}
console.log('Browser QA is emulation, not real iPhone acceptance.')
