// Browser checks for the info-only sign and one audible mechanical cue per manual spin.
// Simulate the Studio wallet locally with a loss. No real money or external traffic.
import {chromium} from '../web/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),cfg=require('../math/config.json');
const sample=require('../math/model.js')(cfg)('base',require('../math/lookup.json').base.examples.loss);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:[process.env.TAP?'--autoplay-policy=user-gesture-required':'--autoplay-policy=no-user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
for(const edition of ['practice','studio']){
 const p=await browser.newPage({viewport:{width:1152,height:648}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
   for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{};
   setInterval(()=>document.querySelector('.center-msg.on')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})),450);
   const orig=AudioBufferSourceNode.prototype.start;
   window.cues=[];window.loops=[];
   const connect=AudioNode.prototype.connect;
   AudioNode.prototype.connect=function(target,...rest){
     if(target===this.context.destination){
       const meter=this.context.createAnalyser();meter.fftSize=4096;
       connect.call(this,meter);
       window.level=()=>{const samples=new Float32Array(4096);meter.getFloatTimeDomainData(samples);return Math.max(...samples.map(Math.abs))};
     }
     return connect.call(this,target,...rest);
   };
   AudioBufferSourceNode.prototype.start=function(...args){
    if(this.loop)window.loops.push(this);if(this.buffer===window.spinBuffer)window.cues.push(performance.now());
    return orig.apply(this,args);
   };
   const decode=AudioContext.prototype.decodeAudioData;
   AudioContext.prototype.decodeAudioData=function(data,ok,bad){
    const size=data.byteLength;
    return decode.call(this,data,b=>{if(size===window.spinSize)window.spinBuffer=b;ok(b)},bad);
   };
 });
 const file=new URL('../dist/practice/Frostbell-Fortune.html?quality=low&testspeed=16',import.meta.url).href;
 const src='dist/studio/frontend/';
 const size=fs.statSync(src+'assets/audio/spin.mp3').size;
 await p.addInitScript(size=>{window.spinSize=size},size);
 if(edition==='studio'){
  await p.route('https://game.test/**',r=>r.fulfill({path:src+new URL(r.request().url()).pathname.slice(1)}));
  let balance=1000000000;
  await p.route('https://rgs.test/**',async r=>{
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, GET, OPTIONS'};
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
   const play=r.request().url().includes('/wallet/play');
   if(play){balance-=1000000;await new Promise(resolve=>setTimeout(resolve,450))}
   return r.fulfill({headers,json:{balance:{amount:balance,currency:'USD'},...(play?{round:{amount:1000000,mode:'base',active:false,state:sample.events,betID:1,payout:0,payoutMultiplier:0}}:{config:{minBet:1000000,maxBet:1000000,stepBet:1000000,defaultBetLevel:1000000,betLevels:[1000000],jurisdiction:{}}})}});
  });
 }
 if(process.env.TAP)await p.addInitScript(()=>{
   const original=window.fetch;
   window.fetch=async function(url,...args){
     if(String(url).endsWith('music_base.mp3')||String(url).length>700000){
       while(!window.__ready)await new Promise(done=>setTimeout(done,40));
     }
     return original.call(window,url,...args);
   };
 });
 await p.goto(edition==='studio'?'https://game.test/index.html?sessionID=test&rgs_url=rgs.test&quality=low&testspeed=16':file,{timeout:90000});
 await p.waitForFunction(()=>window.__fb&&window.spinBuffer,null,{timeout:90000});
 if(process.env.TAP)await p.mouse.click(480,250);
 await p.waitForTimeout(1300);
 const stats=()=>p.evaluate(()=>[window.loops.length,window.level(),window.loops[0]?.buffer.duration]);
 const initial=await stats();
 console.log(edition,'idle loops, amplitude, duration',initial);
 assert.equal(initial[0],1);assert(initial[1]>.0001&&initial[2]>39);
 await p.click('#bSound');await p.waitForTimeout(550);assert((await stats())[1]<.00001);
 await p.click('#bSound');await p.waitForTimeout(650);
 assert((await stats())[1]>.0001);
 const match='8+ MATCHING SYMBOLS WIN ANYWHERE';
 assert(!await p.isVisible('#banner'));
 assert(!(await p.innerText('body')).includes(match));
 for(const [width,height] of [[1152,648],[390,844]]){
  await p.setViewportSize({width,height});
  await p.click('#bMenu');await p.getByText('Game info',{exact:true}).click();
  await p.waitForSelector('.match-rule');
  assert.equal(await p.textContent('.match-rule'),match);
  assert(await p.locator('.match-rule').evaluate(el=>el.scrollWidth<=el.clientWidth&&el.getBoundingClientRect().bottom<=innerHeight));
  await p.click('.modal .close');assert(!await p.isVisible('.match-rule'));
 }
 await p.click('#bSpin');
 assert.equal(await p.evaluate(()=>window.cues.length),1);
 await p.waitForFunction(()=>!window.__fb.snapshot().busy,null,{timeout:120000});
 assert.equal(await p.evaluate(()=>window.cues.length),1);
 await p.waitForTimeout(600);const after=await stats();
 console.log(edition,'after spin',after);assert(after[1]>.0001);
 assert.equal(await p.evaluate(()=>window.loops.at(-1).buffer.duration),initial[2]);
 await p.click('#bSound');await p.keyboard.press('Space');
 await p.waitForFunction(()=>!window.__fb.snapshot().busy,null,{timeout:120000});
 assert.equal(await p.evaluate(()=>window.cues.length),1);
 assert(!(await p.innerText('body')).includes(match));
 assert.deepEqual(errors,[]);
 console.log('PASS',edition,'idle music, mute and restore, info sign on desktop and portrait, no idle sign, one decoded spin cue, mute, settlement');
 await p.close();
}
}finally{await browser.close()}
