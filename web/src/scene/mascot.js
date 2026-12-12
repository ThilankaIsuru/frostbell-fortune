// "Bjorn" — the Frostbell bell-ringer. An original rigged cartoon polar bear built from
// primitives with toon shading and ink outlines; every motion below is authored procedurally.
import * as THREE from 'three';
import { toon, ink, glint } from './ink.js';
import { mat, tex } from './materials.js';
import { bellGeometry } from './models.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const M = (g, m) => new THREE.Mesh(g, m);
const sph = (r, w = 32, h = 24) => new THREE.SphereGeometry(r, w, h);

export function createMascot() {
  const fur = toon(0xeef2fb, { rim: .15, steps: [120, 180, 215, 232] }), furShade = toon(0xfff3e2, { rim: 0, steps: [150, 200, 230, 245] });
  const dark = toon(0x1b1420, { rim: .3 }), pink = toon(0xffa3b4, { rim: .2 }), white = toon(0xffffff, { rim: 0 });
  const sweater = toon(0xd8213a, { rim: .4, map: tex.knit('#ffffff', '#ffe6e6') }), scarfM = toon(0x1f9b46, { rim: .35 }), hatM = toon(0x2a74e8, { rim: .4 });

  const root = new THREE.Group();                       // placed by the stage
  const body = new THREE.Group(); root.add(body);       // bob / jump
  // legs + feet
  [-1, 1].forEach(s => {
    const leg = M(new THREE.CapsuleGeometry(.28, .35, 8, 16), fur); leg.position.set(s * .36, .35, 0); body.add(leg);
    const foot = M(sph(.3), fur); foot.scale.set(1, .55, 1.35); foot.position.set(s * .38, .06, .14); body.add(foot);
    const pad = M(sph(.12, 16, 12), pink); pad.scale.set(1, .5, .3); pad.position.set(s * .38, .07, .53); body.add(pad);
  });
  const torso = new THREE.Group(); torso.position.y = .75; body.add(torso);
  const belly = M(sph(.78), sweater); belly.scale.set(1, 1.05, .85); belly.position.y = .55; torso.add(belly);
  const hem = M(new THREE.TorusGeometry(.66, .09, 12, 40), toon(0xffffff, { rim: .2 })); hem.rotation.x = Math.PI / 2; hem.position.y = .08; hem.scale.set(1, 1, .82); torso.add(hem);
  // sweater motif: a gold bell badge
  const badge = M(bellGeometry(32), mat.gold()); badge.userData.noInk = true; badge.scale.setScalar(.36); badge.position.set(-.075, .58, .724); badge.rotation.x = -.15; torso.add(badge);
  // scarf
  const scarf = M(new THREE.TorusGeometry(.5, .14, 14, 40), scarfM); scarf.rotation.x = Math.PI / 2 - .1; scarf.position.y = 1.18; scarf.scale.set(1, 1, .8); torso.add(scarf);
  const tassel=new THREE.Group();tassel.position.set(.32,1.2,.56);torso.add(tassel);
  const tail=M(new THREE.CapsuleGeometry(.109,.6,6,12),scarfM);tail.position.y=-.33;tassel.add(tail);
  for(let i=0;i<2;i++){
    const trim=M(new THREE.CylinderGeometry(.114,.114,.06,16),toon(0xffda52));trim.position.y=-.56+i*.12;tassel.add(trim);
  }
  for(let i=-1;i<=1;i++){
    const fringe=M(new THREE.CapsuleGeometry(.026,.115,4,6),scarfM);fringe.position.set(i*.068,-.76,.01);tassel.add(fringe);
  }
  // head
  const neck = new THREE.Group(); neck.position.y = 1.32; torso.add(neck);
  const head = new THREE.Group(); head.position.y = .5; neck.add(head);
  const skull = M(sph(.62), fur); skull.scale.set(1.08, .95, .95); head.add(skull);
  const cheeks = M(sph(.36), fur); cheeks.userData.noInk = true; cheeks.scale.set(1.5, .8, 1); cheeks.position.set(0, -.18, .3); head.add(cheeks);
  const muzzle = M(sph(.3), furShade); muzzle.userData.noInk = true; muzzle.scale.set(1.15, .82, .9); muzzle.position.set(0, -.14, .5); head.add(muzzle);
  const nose = M(sph(.12, 20, 14), toon(0x2a1a22, { rim: .3 })); nose.scale.set(1.4, .9, .9); nose.position.set(0, -.04, .76); head.add(nose);
  const ng = glint(.06, .03, 0, .9); ng.position.set(-.03, .0, .86); head.add(ng);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(.1, .018, 6, 20, Math.PI), dark); mouth.rotation.z = Math.PI + .28; mouth.position.set(.05, -.22, .74); mouth.scale.set(1.25, .65, 1); head.add(mouth);
  const eyes = [], lids = [], pupils = [];
  [-1, 1].forEach(s => {
    const eg = new THREE.Group(); eg.position.set(s * .24, .14, .55); head.add(eg);
    const ball = M(sph(.18, 24, 18), toon(0xffffff, { rim: 0, steps: [200, 235, 250, 255] })); ball.scale.set(1, 1.15, .6); ball.userData.noInk = true; eg.add(ball);
    const pupil = M(sph(.105, 20, 14), toon(0x2b1a10, { rim: 0 })); pupil.userData.noInk = true; pupil.position.set(-s * .015, -.015, .085); pupil.scale.set(1, 1.1, .5); eg.add(pupil); pupils.push(pupil);
    const hl = glint(.06, .06, 0, 1); hl.position.set(.035, .045, .11); pupil.add(hl); const hl2 = glint(.025, .025, 0, .9); hl2.position.set(-.03, -.04, .11); pupil.add(hl2);
    const blush = glint(.18, .09, 0, .45); blush.material = blush.material.clone(); blush.material.color.set(0xff8fa8); blush.position.set(s * .1, -.24, .12); eg.add(blush);
    const lid = new THREE.Group(); eg.add(lid); const lidM = M(sph(.19, 20, 12), fur); lidM.scale.set(1.04, 1.15, .68); lidM.userData.noInk = true; lid.add(lidM); lid.userData.m = lidM; lids.push(lid);
    const brow = M(new THREE.CapsuleGeometry(.04, .16, 4, 8), dark); brow.rotation.z = Math.PI / 2 + s * .28; brow.position.set(s * .01, .2, .08); brow.scale.set(1.35, 1.25, 1); eg.add(brow); eg.userData.brow = brow;
    eyes.push(eg);
  });
  [-1, 1].forEach(s => { const ear = M(sph(.2), fur); ear.scale.set(1, 1, .6); ear.position.set(s * .5, .48, -.05); head.add(ear); const inner = M(sph(.11), pink); inner.scale.set(1, 1, .4); inner.position.set(s * .5, .48, .06); head.add(inner); });
  // beanie with pompom (sits low, covering the top of the head)
  const hat = new THREE.Group(); hat.position.set(0, .3, -.02); hat.rotation.z = -.12; head.add(hat);
  const dome = M(new THREE.SphereGeometry(.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hatM); dome.scale.set(1.04, .95, 1); hat.add(dome);
  const cuff = M(new THREE.TorusGeometry(.6, .1, 12, 40), toon(0xffffff, { rim: .2 })); cuff.rotation.x = Math.PI / 2; hat.add(cuff);
  const pom = M(sph(.17), toon(0xffffff, { rim: .3 })); pom.position.y = .6; hat.add(pom);
  [0, 1, 2, 3, 4].forEach(i => { const st = M(sph(.05, 10, 8), toon(0xffcd2e)); st.userData.noInk = true; const a = -1 + i * .5; st.position.set(Math.sin(a) * .56, .22, Math.cos(a) * .52); hat.add(st); });

  // arms (pivot at shoulders)
  const arm = (s) => {
    const pivot = new THREE.Group(); pivot.position.set(s * .7, 1.0, .05); torso.add(pivot);
    const upper = M(new THREE.CapsuleGeometry(.2, .55, 8, 14), sweater); upper.position.y = -.38; pivot.add(upper);
    const cuffA = M(new THREE.TorusGeometry(.2, .06, 8, 20), toon(0xffffff)); cuffA.rotation.x = Math.PI / 2; cuffA.position.y = -.68; pivot.add(cuffA);
    const paw = M(sph(.24), fur); paw.position.y = -.82; pivot.add(paw);
    pivot.rotation.z = s * .25;
    return { pivot, paw };
  };
  const armL = arm(-1), armR = arm(1);
  // hand bell in the right paw
  const bell = new THREE.Group(); bell.position.set(0, -.95, .15); armR.pivot.add(bell);
  const handle = M(new THREE.CylinderGeometry(.06, .07, .42, 14), toon(0x7b3a17, { rim: .3 })); handle.position.y = .18; bell.add(handle);
  const knob = M(sph(.08, 14, 10), mat.gold()); knob.position.y = .4; bell.add(knob);
  const bellBody = M(bellGeometry(48), mat.gold()); bellBody.userData.noInk = true; bellBody.scale.setScalar(.75); bellBody.position.y = -.25; bellBody.rotation.x = 0; bell.add(bellBody);
  const bellPivot = bell;
  ink(root, { thick: .0032, color: 0x1c0d06 });

  // ---------------- animation ----------------
  let gaze=0,track=0,t = 0, blinkT = 2, action = null, lean = 0, leanTarget = 0, look = 0;
  const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  function setPose(p) {
    body.position.y = p.jump; body.rotation.z = p.sway; torso.rotation.x = p.lean;
    neck.rotation.set(p.headX, p.headY, p.headZ);
    armL.pivot.rotation.z = -.25 - p.armL; armL.pivot.rotation.x = -p.armLx;
    armR.pivot.rotation.z = .25 + p.armR; armR.pivot.rotation.x = -p.armRx;
    bellPivot.rotation.z = p.bell;
    eyes.forEach((e, i) => { e.scale.setScalar(p.eye); e.userData.brow.position.y = .2 + p.brow; });
  }
  const api = {
    root, bell: bellBody,
    watch(u){gaze=u;},

    /** name: 'cheer' | 'ring' | 'big' | 'anticipate' | 'calm' | 'surprise' */
    play(name, strength = 1) {
      if (name === 'anticipate') { leanTarget = .22; return; }
      if (name === 'calm') { leanTarget = 0; return; }
      const dur = { cheer: 1.1, ring: 1.5, big: 2.6, surprise: 1.04, dance: 2.55, wave: 1.65, wind: .83, cast: .93 }[name] || 1;
      action = { name, t: 0, dur, strength };
    },
    update(dt, onRing) {
      t += dt; lean += (leanTarget - lean) * Math.min(1, dt * 5);
      const p = { jump: Math.abs(Math.sin(t * 1.6)) * .015, sway: Math.sin(t * .9) * .025, lean: lean, headX: Math.sin(t * .7) * .04 - lean * .4, headY: Math.sin(t * .45) * .18, headZ: Math.sin(t * .8) * .05,
        armL: Math.sin(t * 1.1) * .04, armLx: 0, armR: Math.sin(t * 1.1 + 1) * .04, armRx: .15, bell: Math.sin(t * 2) * .06, eye: 1 + lean * .35, brow: lean * .05 };
      torso.scale.set(1 + Math.sin(t * 1.8) * .023, 1 - Math.sin(t * 1.8) * .023, 1);
      track+=(gaze-track)*Math.min(1,dt*6);
      if(!action && t%6<dt && !gaze)api.play(Math.floor(t/6)%2?'dance':'wave');
      p.headY+=track*.23;p.armL+=lean*3.1;p.armR+=lean*2;
      if (action) {
        const before=action.t/action.dur;

        action.t += dt; const k = Math.min(1, action.t / action.dur); const s = action.strength;
        const a=Math.sin(k*Math.PI),swing=Math.sin(6*Math.PI*k);
        if(action.name==='dance'){
          const step=Math.sin(6*Math.PI*k);
          p.sway+=.14*a*step;p.jump+=.21*a*Math.abs(step);
          p.headZ-=step*.24*a;p.headY+=.35*a*step;p.headX-=.16*a;
          p.armR+=a*(1.61+.74*step);p.armL+=a*(1.19-.68*step);
          p.armRx+=a*.58;p.eye+=.18*a;p.brow+=.08*a;
          p.bell+=a*(.58+Math.sin(12*Math.PI*k));
          if((before<.3&&k>=.3)||(before<.66&&k>=.66))onRing?.(.36);
        }else if(action.name==='wave'){
          p.armR+=a*2.42+.38*a*swing;p.headZ+=a*.28;p.armL+=a*.46;p.bell+=a*swing*.6;p.sway+=a*.09;
        }else if(action.name==='wind'){
          p.jump-=.17*a;p.sway+=a*.105;p.headX+=.32*a;p.headY-=a*.38;
          p.armRx+=1.42*a;p.armL+=.86*a;p.brow+=.07*a;p.bell-=.48*a;
        }else if(action.name==='cast'){
          p.armR+=a*2.55;p.armL+=a*1.6;p.headX-=a*.24;p.headY-=a*.48;
          p.jump+=a*.32;p.sway+=a*.14;p.bell-=a*(1.35+.65*swing);p.eye+=.21*a;
          if(before<.43&&k>=.43)onRing?.(.85);
        }else if (action.name === 'cheer') { const w = Math.sin(k * Math.PI); p.jump += w * .35 * s; p.armL += w * 1.9; p.armR += w * 1.4; p.headX -= w * .25; p.eye += w * .15; p.bell += Math.sin(k * 30) * .9 * w; if (before<.2&&k>=.2) onRing && onRing(.4); }
        else if (action.name === 'ring') { const w = Math.sin(k * Math.PI); p.armR += w * 1.6 + Math.sin(k * 26) * .5 * w; p.armRx += w * .4; p.bell += Math.sin(k * 26) * 1.1 * w; p.headY = -.3 * w; p.brow += .03 * w; if ((before<.2&&k>=.2)||(before<.55&&k>=.55)) onRing && onRing(.6); }
        else if (action.name === 'big') { const hop = Math.abs(Math.sin(k * Math.PI * 3)); const w = Math.sin(k * Math.PI); p.jump += hop * .55; p.armL += w * 2.4; p.armR += w * 2.4 + Math.sin(k * 40) * .3; p.bell += Math.sin(k * 40) * 1.3 * w; p.eye += .3 * w; p.headX -= .3 * w; p.sway += Math.sin(k * 18) * .08 * w; }
        else if (action.name === 'surprise') { const w = Math.sin(k * Math.PI); p.eye += .45 * w; p.brow += .08 * w; p.jump+=w*.31;p.armL+=w*1.68;p.armR+=w*1.13;p.sway+=w*.13;p.headY-=.46*w;p.headZ+=w*.17;p.bell+=swing*w; }
        if (k >= 1) action = null;
      }
      const spring=p.jump*1.4+Math.sin(t*3)*.04;
      pom.position.x=Math.sin(t*5)*(.035+Math.abs(p.jump)*.23);
      hat.rotation.z=-.13-p.sway*.7+spring*.12;
      tassel.rotation.z=.39+.13*Math.sin(t*2.5)+spring*.47;
      tassel.rotation.x=-.4-.18*Math.sin(t*2.5)*.4;
      mouth.scale.y=.82+Math.max(0,p.jump)*2;
      mouth.position.z=.787;
      p.headY=Math.max(-.44,Math.min(.48,p.headY));
      setPose(p);
      // blink
      blinkT -= dt; let lid = .23 - lean * .4;                       // half-lidded "cool" resting look
      if (action && (action.name === 'big' || action.name === 'surprise' || action.name === 'cheer')) lid = .05;
      if (blinkT < 0) { lid = 1; if (blinkT < -.12) blinkT = 2 + Math.random() * 3; }
      lids.forEach(l => { l.userData.m.position.y = .2 - lid * .17; l.userData.m.scale.y = .3 + lid * .85; l.visible = lid > .03; });
      look = Math.sin(t*.9)*.016+track*.042; pupils.forEach(pp => (pp.position.x = look));
    },
  };
  return api;
}
