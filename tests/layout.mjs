import {chromium} from '../web/node_modules/playwright-core/index.mjs';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
const p=await b.newPage();
await p.addInitScript(()=>{for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{}});
await p.goto(new URL('../dist/practice/Frostbell-Fortune.html?quality=low',import.meta.url).href);
await p.waitForFunction(()=>window.__ready,null,{timeout:90000});
for(const [width,height] of [[320,568],[375,667],[390,844],[412,915],[768,1024],[568,340],[667,375],[844,390],[960,540],[1152,648],[1440,900]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(290);
 const bad=await p.evaluate(()=>Array.from(document.querySelectorAll('.bar button')).filter(x=>{const r=x.getBoundingClientRect();return r.width&&(r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||!x.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))}).map(x=>x.id));
 await p.evaluate(()=>document.querySelector('#bBuyMini').click());
 const overflow=await p.evaluate(()=>{let el=document.querySelector('.shop');return el.scrollWidth-el.clientWidth});
 console.log(width,height,bad,overflow);assert(!bad.length&&overflow<=1);
 await p.evaluate(()=>document.querySelector('.shop .close').click());
}
}finally{await b.close()}
