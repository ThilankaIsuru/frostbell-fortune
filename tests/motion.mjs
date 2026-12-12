// Step the real presentation clock, capturing selected WebGL frames on CPU-only CI.
import {chromium} from '../web/node_modules/playwright-core/index.mjs';
import {strict as assert} from 'node:assert';
import fs from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage({viewport:{width:1152,height:648}});
const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
await page.addInitScript(()=>{
 const raf=window.requestAnimationFrame.bind(window);let paused=false,scheduled=[],next=0,stop=0,render=true;
 window.resume=(which,after)=>{paused=false;window.marker='';next=which;stop=after;scheduled.splice(0).forEach(cb=>window.requestAnimationFrame(cb))};
 window.resume('.cluster',7);
 for(const key of ['drawElements','drawArrays','drawArraysInstanced','drawElementsInstanced']){
   const draw=WebGL2RenderingContext.prototype[key];
   WebGL2RenderingContext.prototype[key]=function(...args){if(render)return draw.apply(this,args)};
 }
 let now=0;
 window.requestAnimationFrame=cb=>raf(t=>{
    if(paused){scheduled.push(cb);return;}
    const ready=!!window.__fb;
    if(!ready){cb(t);now=performance.now();return}
    const freeze=next&&document.querySelector(next)&&--stop<=0;
    render=!!freeze;
    now+=40;cb(now);
    if(freeze){paused=true;window.marker=next}
 });
});
await page.goto(new URL('../dist/practice/Frostbell-Fortune.html?demo=3&quality=low',import.meta.url).href,{waitUntil:'commit'});
const snap=async n=>{await page.screenshot({path:'tests/out/'+n+'.jpg',quality:93,timeout:220000});console.log(n)};
await page.waitForTimeout(1050);await snap('brand');
for(const [n,sel,frames] of [['highlight','.cluster',7],['flight','.comet',13],['factor','.product',8],['amount','.product.paid',7],['settled','#hud',56],['portrait','#hud',4]]){
 if(n==='portrait')await page.setViewportSize({width:390,height:844});
 if(n!=='highlight')await page.evaluate(([sel,frames])=>window.resume(sel,frames),[sel,frames]);
 await page.waitForFunction(sel=>window.marker===sel,sel,{polling:100,timeout:220000});
 await snap(n);
 if(['settled','portrait'].includes(n)){
   await page.evaluate(()=>{document.querySelector('#bBuyMini').click();document.querySelector('#overlay').classList.add('on')});
   await page.waitForTimeout(410);
   await snap(n+'-shop');
   await page.evaluate(()=>document.querySelector('.shop .close').click());
 }
}
await page.waitForSelector('#iceLight',{state:'hidden',timeout:5000});const s=await page.evaluate(()=>window.__fb.snapshot());console.log(s);
assert.equal(s.busy,false);assert.equal(s.balance,10000000000);assert.match(s.win,/3\.80/);assert.deepEqual(errors,[]);
}finally{await browser.close()}
