// Camera-space accents for the 3D board. All timings share the round clock, including skip.
import {clock, Ease} from '../core/anim.js';
const tau=Math.PI*2,cos=Math.cos,sin=Math.sin;
export function ice(stage, reduced){
  const canvas=document.createElement('canvas');
  canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
  canvas.hidden=true;canvas.id='iceLight';canvas.setAttribute('aria-hidden','true');
  document.querySelector('#hud').before(canvas);
  const g=canvas.getContext('2d'),live=new Set();
  let painted=false;
  function add(dur,paint){
    if(reduced())return;
    const obj={k:0,paint};live.add(obj);
    clock.tween({duration:dur,ease:Ease.linear,update:k=>obj.k=k,complete:()=>live.delete(obj)});
  }
  clock.onFrame(()=>{
    if(!live.size||reduced()){
      canvas.hidden=true;
      if(painted){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);painted=false}
      return;
    }
    canvas.hidden=false;
    const {w,h,board:b}=stage.layout,d=Math.min(1.5,devicePixelRatio,1550/w);
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    }
    g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
    painted=live.size>0;
    if(!reduced())for(const a of live){g.save();a.paint(a.k,b.h/5.86,b.x+b.w/2,b.y+b.h/2);g.restore()}
  });
  function flash(x,y,r,color,alpha){
    const a=g.createRadialGradient(x,y,0,x,y,r);
    a.addColorStop(0,color);a.addColorStop(1,color+'00');
    g.save();g.globalAlpha*=alpha;g.fillStyle=a;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
  }
  function spark(x,y,r,theta,col){
    g.save();g.translate(x,y);g.rotate(theta);g.fillStyle=col;g.beginPath();
    for(let i=0;i<8;i++){let a=i*tau/8,d=i%2?r*.21:r;g.lineTo(d*cos(a),d*sin(a))}
    g.closePath();g.fill();g.restore()
  }
  function ring(x,y,r,w,color){
    g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,tau);g.stroke()
  }
  function flakes(x,y,r,k,n){
    for(let j=0;j<n;j++){
      const a=tau*j/n+k*.58,d=r*(.7+.3*cos(j*34));
      spark(x+d*cos(a),y+d*sin(a),(.045+.032*cos(j*7))*r,a+k*6,j%3?'#ffed93':'#ffffff');
    }
  }
  return {
    winners(cells,duration){
      add(duration,(k,s,x,y)=>{
        g.globalAlpha=Math.min(1,k*7,(1-k)*6);
        g.globalCompositeOperation='lighter';
        for(const {c,r,cell} of cells){
          const pt=stage.worldToPx(cell.obj.getWorldPosition(cell.obj.position.clone()));
          const a=pt.x,b=pt.y,rad=.463*s;
          g.save();g.translate(a,b);
          g.strokeStyle='#ffb82e';g.shadowBlur=Math.min(8,s*.1);g.shadowColor='#ffb82e';g.lineWidth=.033*s;
          g.beginPath();g.roundRect(-rad,-rad,rad*2,rad*2,s*.135);g.stroke();
          g.lineWidth=s*.011;g.strokeStyle='#fffcbb';g.stroke();g.shadowBlur=0;
          const t=(k+c*.06+r*.03)*tau;
          for(let j=0;j<2;j++){
            const angle=t+j*Math.PI;
            const d=rad/Math.max(Math.abs(sin(angle)),Math.abs(cos(angle)),.78);
            spark(cos(angle)*d,sin(angle)*d,s*(.115+.04*sin(t)),t,'#fff7ca');
          }
          if(cell.code===5)flash(0,-s*.15,s*.34,'#ffd942',.86*sin(k*Math.PI));
          g.restore();
        }
      })
    },
    fracture(cells){
      add(.73,(k,s,x,y)=>{
        for(const {c,r} of cells){
          const a=x+(c-2.5)*s,b=y+(r-2)*s;
          const u=Math.max(0,(k-.1-c*.026)*1.32);
          if(u<=0||u>=1)continue;
          const d=Ease.outCubic(u);
          g.globalAlpha=1-u;
          flash(a,b,s*.7,'#bdfaff',1-u);
          ring(a,b,(.17+.48*d)*s,Math.max(.5,(1-u)*s*.056),'#fff7c3');
          for(let j=0;j<11;j++){
            const t=j*2.4+c+r*.85,range=d*s*(.27+.51*(j%5)/4);
            g.save();g.translate(a+cos(t)*range,b+sin(t)*range+s*u*u*.58);
            g.rotate(t+u*6);g.scale(s*(1-u*.55),s*(1-u*.55));
            g.fillStyle=['#ffffff','#9beaff','#ffcf46'][j%3];
            g.beginPath();g.moveTo(-.04,-.1);g.lineTo(.055,-.028);g.lineTo(.025,.128);g.closePath();g.fill();g.restore()
          }
        }
      })
    },
    summon(source,dur){
      add(dur,(k,s)=>{
        let a=stage.bellPoint(),b=source();
        const q=sin(k*Math.PI);
        if(a&&a.x<innerWidth&&a.y>0&&stage.layout.kind==='landscape'){
          for(let i=0;i<30;i++){
            const u=Math.max(0,Math.min(1,k*1.75-.22-i*.017));
            if(u<=0||u>=1)continue;
            const x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u-s*1.2*sin(u*Math.PI);
            flash(x,y,s*.16,'#fff275',.56);spark(x,y,s*(.11-i*.002),i,'#fffdde');
          }
        }
        g.globalAlpha=q;
        ring(b.x,b.y,s*(.55+.25*k),.04*s,'#fff3b3');
        flakes(b.x,b.y,s*.94,k,14);
      })
    },
    crown(duration){
      add(duration,(k,s,x,y)=>{
        const v=Math.min(1,k*6,(1-k)*5);
        g.globalAlpha=v;
        flash(x,y,3.95*s,'#060525',1);
        flash(x,y,2.85*s,'#180731',.95);
        g.translate(x,y);
        const r=s*(1.12+.34*Ease.outBack(Math.min(1,k*4)));
        for(let j=0;j<32;j++){
          g.save();g.rotate(tau*j/32+.46*k);
          const length=r*(j%2?1.55:2.14);
          const ray=g.createLinearGradient(0,0,length,0);
          ray.addColorStop(0,'#ff9d16');ray.addColorStop(.53,'#ffb61a77');ray.addColorStop(1,'#ffdb4000');
          g.fillStyle=ray;g.beginPath();g.moveTo(0,0);g.lineTo(length,-.08*length);g.lineTo(length,.08*length);g.fill();g.restore();
        }
        flash(0,0,1.55*r,'#fff195',.85);
        g.save();g.rotate(k*1.65);
        for(let j=0;j<6;j++){
          g.rotate(tau/6);g.beginPath();g.moveTo(0,0);g.lineTo(r*1.37,0);
          for(let a of [-1,1]){g.moveTo(.86*r,0);g.lineTo(1.13*r,a*r*.27)}
          g.strokeStyle='#fff7be';g.lineWidth=s*.043;g.stroke();
          spark(r*1.37,0,r*.105,k*5,'#fff');
        }g.restore();
        g.fillStyle='#421544';g.beginPath();g.arc(0,0,r*.83,0,tau);g.fill();
        ring(0,0,.87*r,s*.084,'#ff9924');ring(0,0,.92*r,s*.024,'#fffcd6');ring(0,0,.8*r,s*.024,'#ffe576');
        flakes(0,0,r*1.91,k,26);
        if(k>.43)flakes(0,0,r*(1+2*(k-.43)),k*3,18);
      })
    },
    fireworks(){
      add(1.85,(k,s,x,y)=>{
        for(let i=0;i<4;i++){
          const t=Math.max(0,(k-i*.132)*1.65);if(!t||t>=1)continue;
          const a=x+(i%2?1:-1)*(innerWidth*.36),b=y-(1.55+(i%3)*.44)*s;
          g.globalAlpha=1-t;
          for(let j=0;j<32;j++){
            const angle=tau*j/32,rad=(j%2?1.24:.89)*s*Ease.outCubic(t);
            const u=a+cos(angle)*rad,v=b+sin(angle)*rad+t*t*s*.84;
            g.strokeStyle=i%2?'#ffdb72':'#99faff';g.lineWidth=1.8;
            g.beginPath();g.moveTo(u,v);g.lineTo(u-.15*rad*cos(angle),v-.15*rad*sin(angle)-t*s*.11);g.stroke();
            spark(u,v,s*.065,angle+k,'#ffffff');
          }
        }
      })
    }
  }
}
