// Step the real presentation clock, capturing selected WebGL frames on CPU-only CI.
import {chromium} from '../web/node_modules/playwright-core/index.mjs';
import {strict as assert} from 'node:assert';
import fs from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage({viewport:{width:1136,height:662}});
const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
await page.addInitScript(()=>{
 const raf=window.requestAnimationFrame.bind(window);let paused=false,scheduled=[],next=0,stop=0,render=true;
 window.resume=(which,after)=>{paused=false;window.marker='';next=which;stop=after;scheduled.splice(0).forEach(cb=>window.requestAnimationFrame(cb))};
 window.resume('#hud',3);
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
await page.goto(new URL('../dist/practice/Frostbell-Fortune.html?quality=low',import.meta.url).href,{waitUntil:'commit'});
const snap=async n=>{await page.screenshot({path:'tests/out/'+n+'.jpg',quality:93,timeout:220000});console.log(n)};
await page.waitForFunction(()=>window.marker==='#hud',null,{polling:100,timeout:160000});
await page.evaluate(()=>{document.querySelector('#bBuyMini').click();document.querySelector('#overlay').classList.add('on')});
await page.waitForTimeout(600);
await snap('ante-shop');
await page.evaluate(()=>document.querySelector('#anteSwitch').click());
assert.equal(await page.textContent('#bet'),'2.00 FUN');
await page.evaluate(()=>window.resume('#hud',33));
await page.waitForFunction(()=>window.marker==='#hud',null,{polling:100,timeout:160000});
await snap('ante-active');
assert.deepEqual(errors,[]);
}finally{await browser.close()}
