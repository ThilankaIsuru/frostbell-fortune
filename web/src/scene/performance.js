// Local art direction, per cloned instance. Never mutate shared textures or materials.
const pi=Math.PI,sin=Math.sin,tauTurn=t=>2*pi*t*t*(3-2*t);
export function rig(o, code) {
  const part=name=>o.getObjectByName(name);
  const accent=part('festive'),lid=part('giftTop'), flakes=part('flakes'), bell=part('clapper'), heart=part('core');
  return (beat, strength, time=0)=>{
    const w=sin(pi*beat)*strength, kick=sin(2*pi*beat)*w, swing=sin(4*pi*beat)*w;
    let x=0,y=0,z=0,lift=0;
    switch(code){
      case 0: y=1.38*kick; x=.48*w;z=.34*swing; break;
      case 1: z=-.64*kick; y=.78*w; lift=.132*w;break;
      case 2: y=.91*swing; z=strength>1?tauTurn(beat):.23*kick;break;
      case 3: x=-.71*kick; z=.61*swing;break;
      case 4: x=.24*kick; y=-1.15*kick;lift=.12*w;break;
      case 5:
        lid.position.y=.18+.243*w;lid.rotation.z=-.42*w;lift=-.118*w; lid.rotation.x=-.55*w;
        y=.36*kick; z=.09*swing;break;
      case 6:
        flakes.rotation.y=time*.72+beat*pi*2;
        flakes.position.y=.026*sin(time*1.6)+.045*w;
        z=.32*swing; y=.28*kick;break;
      case 7:
        z=.61*swing;bell.position.x=-.18*swing; x=.22*w;break;
      case 8:
        z=.36*kick; y= strength>.9?2*pi*(beat*beat*(3-2*beat)):.9*kick;break;
      case 9:
        lift=.16*w; z=.46*kick;y=.57*w;break;
      default:
        heart.scale.setScalar(1+.44*w+.09*sin(time*4));
        z=.13*kick; x=-.14*w;
    }
    if(accent)accent.rotation.z=sin(time*2)*.18+2.3*w;
    o.rotation.set(x,y,z);o.position.z=.22*w;
    o.children[0].position.y=o.userData.restY+lift;
  };
}
