import {chromium} from '../web/node_modules/playwright-core/index.mjs';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
const p=await b.newPage();
await p.addInitScript(()=>{for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{}});
await p.goto(new URL('../dist/practice/Frostbell-Fortune.html?quality=low',import.meta.url).href);
await p.waitForFunction(()=>window.__ready,null,{timeout:90000});
let failures=0;
for(const [width,height] of [[1420,827],[1136,662],[1366,768],[1280,720],[1024,600],[960,540],[800,600],[768,1024],[390,844],[375,667],[320,568],[844,390],[568,340],[1440,900]]){
 await p.setViewportSize({width,height});
 await p.waitForTimeout(150);
 await p.evaluate(()=>document.querySelector('#bBuyMini').click());
 await p.waitForTimeout(350);
 const result=await p.evaluate(()=>{
   const body=document.querySelector('.shop-body'),foot=document.querySelector('.shop-foot'),group=document.querySelector('.shop');
   const misses=[];
   function hit(b){
     const r=b.getBoundingClientRect();
     return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }
   for(const b of group.querySelectorAll('button')){
     b.scrollIntoView({block:'nearest',behavior:'instant'});
     if(!hit(b))misses.push(b.id||b.dataset.mode||b.className);
   }
   return {scroll:body.scrollHeight-body.clientHeight,overflow:Math.max(body.scrollWidth-body.clientWidth,group.scrollWidth-group.clientWidth),gap:Math.round(foot.getBoundingClientRect().top-body.getBoundingClientRect().bottom),misses};
 });
 console.log(width,height,JSON.stringify(result));
 if(result.gap<0||result.overflow>1||result.misses.length||(width>=960&&height>=600&&result.scroll>1))failures++;
 await p.evaluate(()=>document.querySelector('.shop .close').click());
}
assert.equal(failures,0)
}finally{await b.close()}
