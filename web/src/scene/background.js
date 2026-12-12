// The world behind the board: an illustrated twilight Christmas street (stylised 3D with ink
// outlines) — painted sky shader with stars and aurora, moon, cottages, string lights, a lit
// Christmas tree, lamp posts, snowbanks and falling snow. Entirely procedural.
import * as THREE from 'three';
import { toon, ink, glint } from './ink.js';
import { mat } from './materials.js';
import { starShape } from './models.js';

const skyVert = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const skyFrag = `
uniform float uTime; uniform float uAurora; uniform float uMood; varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
void main(){
  vec3 d = normalize(vDir); float h = d.y;
  float a=atan(d.x,-d.z);
  vec3 c=mix(vec3(.66,.206,.27),vec3(.043,.046,.23),smoothstep(-.015,.134,h));
  c=mix(c,vec3(.002,.009,.073),smoothstep(.11,.24,h));
  c=mix(c,vec3(.09,.015,.18),uMood*.55);
  vec2 uv=vec2(a,h)*174.;
  float seed=hash(floor(uv));
  vec2 q=fract(uv)-.5;
  float light=1.-smoothstep(0.,.17,length(q));
  float crossLight=max(0.,1.-abs(q.x*q.y)*140.)*(1.-smoothstep(.01,.48,length(q)));
  c+=vec3(.86,.95,1.)*step(.938,seed)*(light+crossLight*.56)*smoothstep(.02,.14,h)*(.63+.37*sin(uTime*2.+seed*730.));
  // Three wind-driven curtains of light inside the camera's 28 degree field.
  for(int i=0;i<3;i++){
    float k=float(i),x=a+k*.19, drift=uTime*(.52+.08*k);
    float base=.092+.041*k+.033*sin(10.*x+drift)+.012*sin(28.*x-drift);
    float y=h-base;
    float ribbon=exp(-abs(y)*122.)*.34 + exp(-abs(y)*24.)*smoothstep(-.008,.014,y);
    float streak=.42+.58*noise(vec2(190.*x+17.*y+drift*4.,drift));
    vec3 color=mix(vec3(.012,.63,.55),vec3(.38,.07,.92),smoothstep(.0,.095,y)+.15*k);
    color=mix(color,vec3(.91,.2,.48),uMood*.37);
    c+=ribbon*color*streak*uAurora*.83;
  }
  gl_FragColor = vec4(c,1.);
}`;
function rand(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export function createBackground(scene, quality) {
  const root = new THREE.Group(); scene.add(root);
  scene.fog = new THREE.Fog(0x26356d, 37, 94);
  const skyU = { uTime: { value: 0 }, uAurora: { value: .8 }, uMood: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 24), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.renderOrder = -10; root.add(sky);
  const r = rand(4242);

  // moon with painted craters and halo
  const moon = new THREE.Group(); moon.position.set(-24, 19, -90); root.add(moon);
  moon.add(new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), new THREE.MeshBasicMaterial({ color: 0xfff3c8, fog: false, toneMapped: false })));
  [[1.2, 1, .9], [-1.5, -.6, .6], [.4, -1.8, .5], [-.6, 1.6, .35]].forEach(([x, y, s]) => { const c = new THREE.Mesh(new THREE.CircleGeometry(s, 24), new THREE.MeshBasicMaterial({ color: 0xf0dca0, fog: false, toneMapped: false })); c.position.set(x, y, .01); moon.add(c); });
  const halo = new THREE.Mesh(new THREE.CircleGeometry(14, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; void main(){ float d=length(vUv-.5)*2.; gl_FragColor=vec4(vec3(1.,.9,.7), pow(max(0.,1.-d),2.)*.45); }' }));
  halo.position.z = -.2; moon.add(halo);

  // distant hills + pine silhouettes
  [[-80, 0x4a3f86, 16], [-60, 0x5b4f9a, 10]].forEach(([z, color, height]) => {
    const shape = new THREE.Shape(); const w = 300; shape.moveTo(-w / 2, -12);
    for (let i = 0; i <= 60; i++) { const x = -w / 2 + i * w / 60; shape.lineTo(x, height * (.3 + .35 * Math.abs(Math.sin(i * .31 + z)) + .15 * r())); }
    shape.lineTo(w / 2, -12); shape.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, fog: false })); m.position.set(0, -9, z); root.add(m);
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), toon(0xe9f1ff, { rim: 0 })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -9.5, -50); root.add(ground);

  // pine forest behind the town
  const nTrees = quality === 'high' ? 160 : 90;
  const tierGeo = new THREE.ConeGeometry(1, 1.5, 7); const trees = new THREE.InstancedMesh(tierGeo, toon(0x1f6b4a, { rim: 0 }), nTrees * 3); const capsI = new THREE.InstancedMesh(new THREE.ConeGeometry(.55, .5, 7), toon(0xffffff, { rim: 0 }), nTrees * 3);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < nTrees; i++) { const z = -34 - r() * 30, x = (r() - .5) * 140, s = 2 + r() * 2.5;
    for (let k = 0; k < 3; k++) { sc.set(s * (1 - k * .24), s, s * (1 - k * .24)); p.set(x, -9.5 + s * (.6 + k * .62), z); m4.compose(p, q, sc); trees.setMatrixAt(i * 3 + k, m4); p.y += s * .42; sc.multiplyScalar(.98); m4.compose(p, q, sc); capsI.setMatrixAt(i * 3 + k, m4); } }
  root.add(trees, capsI);

  // ---- the street ----
  const town = new THREE.Group(); root.add(town);
  const WALLS = [0xd9473b, 0x2f9bb5, 0xf2cf6b, 0x8a52c4, 0x3fae6a, 0xf08a3c, 0x4b6fd8];
  const windowM = toon(0xffd977, { emissive: 0xffa53a, emissiveIntensity: 1.6, rim: 0 });
  const frameM = toon(0xffffff, { rim: 0 }), roofM = toon(0xffffff, { rim: .2 }), doorM = toon(0x6b2f12), trimM = toon(0x3b2416);
  const windows = [];
  function cottage(x, z, w, h, d, color, rotY) {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(color, { rim: .15 })); wall.position.y = h / 2; g.add(wall);
    const roofShape = new THREE.Shape(); roofShape.moveTo(-w / 2 - .4, 0); roofShape.lineTo(0, h * .62); roofShape.lineTo(w / 2 + .4, 0); roofShape.closePath();
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: d + .6, bevelEnabled: true, bevelThickness: .15, bevelSize: .12, bevelSegments: 2 }), roofM); roof.position.set(0, h, -d / 2 - .3); g.add(roof);
    const under = new THREE.Mesh(new THREE.BoxGeometry(w + .7, .18, d + .7), trimM); under.position.y = h + .02; g.add(under);
    const chim = new THREE.Mesh(new THREE.BoxGeometry(w * .14, h * .5, w * .14), toon(0x8a3b2a)); chim.position.set(w * .26, h * 1.35, 0); g.add(chim);
    const chimCap = new THREE.Mesh(new THREE.BoxGeometry(w * .2, .2, w * .2), roofM); chimCap.position.set(w * .26, h * 1.62, 0); g.add(chimCap);
    const cols = w > 3.2 ? 3 : 2;
    for (let fl = 0; fl < 2; fl++) for (let i = 0; i < cols; i++) {
      if (fl === 0 && i === Math.floor(cols / 2)) continue;
      const wx = -w / 2 + (i + .5) * w / cols, wy = h * (.3 + fl * .38);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(w * .22, h * .24, .08), frameM); fr.position.set(wx, wy, d / 2 + .02); g.add(fr);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(w * .17, h * .19), windowM); gl.position.set(wx, wy, d / 2 + .065); gl.userData.noInk = true; g.add(gl); windows.push(gl);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w * .17, .05, .02), frameM); bar.position.set(wx, wy, d / 2 + .075); bar.userData.noInk = true; g.add(bar);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(w * .26, .1, .25), roofM); sill.position.set(wx, wy - h * .13, d / 2 + .1); g.add(sill);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(w * .22, h * .42, .1), doorM); door.position.set(0, h * .21, d / 2 + .03); g.add(door);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(w * .07, w * .025, 8, 20), toon(0x1f9b46)); wreath.position.set(0, h * .32, d / 2 + .1); g.add(wreath);
    const bow = new THREE.Mesh(new THREE.SphereGeometry(w * .025, 8, 6), toon(0xe8162f)); bow.position.set(0, h * .25, d / 2 + .13); g.add(bow);
    g.position.set(x, -9.5, z); g.rotation.y = rotY; ink(g, { thick: .0022, color: 0x2a1530 }); town.add(g);
    return g;
  }
  // left and right rows recede toward the town square
  const L = [[-12, -10, 4.4, 4.2], [-16.5, -15, 4, 5], [-20, -21, 4.6, 4.4], [-23, -28, 4.2, 5.4], [-14, -30, 3.6, 4]];
  const Rr = [[12.5, -10, 4.2, 4.6], [17, -15.5, 4.4, 4], [20.5, -21, 4, 5.2], [23.5, -28, 4.6, 4.4], [15, -31, 3.8, 4.2]];
  L.forEach(([x, z, w, h], i) => cottage(x, z, w, h, 3.6, WALLS[i % WALLS.length], .55));
  Rr.forEach(([x, z, w, h], i) => cottage(x, z, w, h, 3.6, WALLS[(i + 3) % WALLS.length], -.55));
  // clock tower at the end of the square
  const tower = new THREE.Group(); tower.position.set(4, -9.5, -38);
  const tb = new THREE.Mesh(new THREE.BoxGeometry(3.2, 13, 3.2), toon(0xc9a27a)); tb.position.y = 6.5; tower.add(tb);
  const face = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), toon(0xfff3d0, { emissive: 0xffd27a, emissiveIntensity: .6 })); face.position.set(0, 10.5, 1.62); tower.add(face);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5, 4), roofM); spire.rotation.y = Math.PI / 4; spire.position.y = 15.5; tower.add(spire);
  ink(tower, { thick: .002, color: 0x2a1530 }); town.add(tower);

  // Brass town clock with moving gear hands and copper eaves.
  const iron=new THREE.MeshBasicMaterial({color:0x321638,fog:false});
  const brass=new THREE.MeshBasicMaterial({color:0xffb52e,fog:false});
  const clockFace=new THREE.Group();clockFace.position.set(0,10.5,1.66);tower.add(clockFace);
  face.material=new THREE.MeshBasicMaterial({color:0xffdf8a,fog:false});
  for(const [r,m] of [[1.16,iron],[1.063,brass],[.99,iron]]){
    const rim=new THREE.Mesh(new THREE.TorusGeometry(r,r===1.16?.085:.036,7,48),m);clockFace.add(rim);
  }
  for(let i=0;i<12;i++){
    const mark=new THREE.Mesh(new THREE.BoxGeometry(.066,i%3?.13:.225,.05),iron);
    const a=i*Math.PI/6;mark.position.set(Math.sin(a)*.83,Math.cos(a)*.83,.06);mark.rotation.z=-a;clockFace.add(mark);
  }
  const hand=len=>{
    const pivot=new THREE.Group();
    const blade=new THREE.Mesh(new THREE.BoxGeometry(.087,len,.06),iron);blade.position.set(0,len*.37,.11);pivot.add(blade);clockFace.add(pivot);return pivot;
  };
  const minute=hand(.91),hour=hand(.63);
  const hub=new THREE.Mesh(new THREE.SphereGeometry(.106,12,8),brass);hub.position.z=.18;clockFace.add(hub);
  for(const y of [8.76,12.32,12.88]){
    const trim=new THREE.Mesh(new THREE.BoxGeometry(3.58,.16,3.59),iron);trim.position.y=y;tower.add(trim);
    const ridge=new THREE.Mesh(new THREE.BoxGeometry(3.69,.065,3.7),brass);ridge.position.y=y+.094;tower.add(ridge);
  }
  const finial=new THREE.Mesh(new THREE.OctahedronGeometry(.33),brass);finial.scale.y=1.9;finial.position.y=18.22;tower.add(finial);

  // big Christmas tree (left, behind the feature panel)
  const xmas = new THREE.Group(); xmas.position.set(-9.5, -9.5, -16);
  [[3.3, 3.6, 2], [2.6, 3.2, 4.4], [1.9, 2.8, 6.6], [1.2, 2.2, 8.5]].forEach(([rad, h, y]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 12), toon(0x1f8a4c, { rim: .25 })); c.position.y = y; xmas.add(c); });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.4, .5, 1.4, 10), toon(0x6b2f12)); trunk.position.y = .5; xmas.add(trunk);
  const topStar = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(.9, .4), { depth: .25, bevelEnabled: true, bevelThickness: .1, bevelSize: .08, bevelSegments: 1 }), mat.gold()); topStar.position.y = 10.2; xmas.add(topStar);
  ink(xmas, { thick: .0025, color: 0x12301f });
  const ornColors = [0xff3b4e, 0xffcd2e, 0x3aa6ff, 0xff7ad6, 0xffffff];
  const treeBulbs = [];
  for (let i = 0; i < 46; i++) { const y = 1.4 + r() * 7.4, rad = (1 - (y - 1) / 9) * 3.1, a = r() * Math.PI * 2; const c = ornColors[i % 5];
    const b = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6 })); b.position.set(Math.cos(a) * rad * .92, y, Math.sin(a) * rad * .92 + .2); xmas.add(b); treeBulbs.push(b); }
  town.add(xmas);

  // string lights across the street
  const bulbs = [];
  const bulbGeo = new THREE.SphereGeometry(.13, 10, 8); const cols = [0xffc93a, 0xff4f5e, 0x58c8ff, 0x7dff8f, 0xff9bd6];
  [[-12, 13, -8, 5.5], [-16, 17, -14, 7], [-20, 20, -20, 8.5]].forEach(([x0, x1, z, y], li) => {
    const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector3(x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * 2.2, z)); }
    const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, .03, 4), toon(0x1a1020)); town.add(wire);
    for (let i = 1; i < 24; i++) { const c = cols[(i + li) % cols.length]; const b = new THREE.Mesh(bulbGeo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.2 })); b.position.copy(pts[i]); b.position.y -= .2; b.scale.y = 1.3; town.add(b); bulbs.push(b); }
  });
  // lamp posts
  [[-13.5, -7], [13.8, -7.5]].forEach(([x, z]) => {
    const g = new THREE.Group(); g.position.set(x, -9.5, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 7, 10), toon(0x22263a)); pole.position.y = 3.5; g.add(pole);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, .9, 6), toon(0xffe39a, { emissive: 0xffb04a, emissiveIntensity: .7 })); lamp.position.y = 7.3; g.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.6, .5, 6), toon(0x22263a)); cap.position.y = 8; g.add(cap);
    const snow = new THREE.Mesh(new THREE.SphereGeometry(.45, 12, 8), roofM); snow.scale.y = .4; snow.position.y = 8.2; g.add(snow);
    const garl = new THREE.Mesh(new THREE.TorusGeometry(.3, .09, 8, 16), toon(0x1f9b46)); garl.position.y = 5.6; garl.rotation.x = Math.PI / 2; g.add(garl);
    ink(g, { thick: .0025, color: 0x1a1020 }); town.add(g);
  });
  // foreground snowbanks
  const bankG = new THREE.SphereGeometry(1, 24, 16);
  [[-11, -9.6, -2, 4, 1.6], [-7, -9.8, 0, 3, 1.2], [11, -9.6, -2, 4.4, 1.6], [7.5, -9.8, 0, 3, 1.1], [0, -10.4, -1, 9, 1.3]].forEach(([x, y, z, w, h]) => { const b = new THREE.Mesh(bankG, toon(0xf4f8ff, { rim: .3 })); b.scale.set(w, h, 2); b.position.set(x, y, z); ink(b, { thick: .002, color: 0x5a6a9a }); town.add(b); });

  // falling snow (two layers)
  const snowLayers = [];
  const makeSnow = (count, spread, size, depth, speed) => {
    const geo = new THREE.BufferGeometry(); const pos = new Float32Array(count * 3); const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) { pos[i * 3] = (r() - .5) * spread; pos[i * 3 + 1] = (r() - .5) * 40; pos[i * 3 + 2] = depth[0] + r() * (depth[1] - depth[0]); seed[i] = r() * 100; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uSize: { value: size }, uSpeed: { value: speed }, uPx: { value: 1 } },
      vertexShader: `attribute float seed; uniform float uTime,uSize,uSpeed,uPx; varying float vA;
        void main(){ vec3 p = position; p.y = mod(p.y - uTime*uSpeed*(0.7+fract(seed)*.6) + 20., 40.) - 20.;
          p.x += sin(uTime*.6 + seed)*.6; p.z += cos(uTime*.4 + seed)*.3;
          vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uSize*uPx*(30./-mv.z); vA = smoothstep(-90.,-6.,mv.z); }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(1.,1.,1.,smoothstep(.5,.15,d)*vA*.9); }` });
    const pts = new THREE.Points(geo, m); pts.frustumCulled = false; root.add(pts); snowLayers.push(m);
  };
  makeSnow(quality === 'high' ? 1300 : 650, 86, 4.5, [-60, -8], 1.6);
  makeSnow(quality === 'high' ? 220 : 120, 32, 5.8, [-5, 6], 2.4);

  let mood=0,moodTarget=0,power=0;
  // Layered groups keep the buildings anchored while the lights pass over them.
  const street=new THREE.Group();town.add(street);
  for(const b of bulbs)street.attach(b);
  const smokeGeo=new THREE.SphereGeometry(1,8,6);
  const puffs=[];
  for(const house of [...town.children].slice(0,10)){
    const chimney=house.children[4]; if(!chimney)continue;
    for(let i=0;i<4;i++){
      const mist=new THREE.Mesh(smokeGeo,new THREE.MeshBasicMaterial({color:0xffe1df,transparent:true,opacity:0,depthWrite:false}));
      house.add(mist);puffs.push({mist,start:chimney.position,phase:i/4+house.position.x});
    }
    house.position.y+=1.35;
  }
  tower.position.set(-17.65,-6.0,-38);
  xmas.position.x=-8.65;
  moon.position.set(-24,18,-90);
  const shooting=new THREE.Group();root.add(shooting);
  const star=new THREE.Mesh(new THREE.OctahedronGeometry(.35),new THREE.MeshBasicMaterial({color:0xfff2bd,fog:false}));
  shooting.add(star);
  for(let j=1;j<19;j++){
    const s=new THREE.Mesh(star.geometry,new THREE.MeshBasicMaterial({color:0xc8ffff,transparent:true,opacity:(1-j/19)*.8,depthWrite:false,fog:false}));
    s.scale.set(2.1*(1-j/20),.4*(1-j/20),.4);s.position.x=-.51*j;shooting.add(s);
  }
  shooting.rotation.z=-.24;

  return {
    root, sky: skyU, windows, surge(k){power=Math.max(power,k);},
    setFreeSpins(on) { moodTarget = on ? 1 : 0; },
    update(t, dt, px) {
      skyU.uTime.value = t; mood += (moodTarget - mood) * Math.min(1, dt * 1.5);
      skyU.uMood.value = mood; skyU.uAurora.value=1.08+mood*.55+power*.7;
      power*=Math.exp(-dt*2.45);
      minute.rotation.z=-.87-t*.36; hour.rotation.z=1.24-t*.03;
      street.position.y=.12*Math.sin(t*1.5);
      const u=((t+1)%10)/3.4;shooting.visible=u<1;
      shooting.position.set(-51+100*u,26-u*21,-81);star.rotation.y=t*5;
      for(const {mist,start,phase} of puffs){
        const k=(t*.32+phase+100)%1;
        mist.position.set(start.x+1.3*k*k+.19*Math.sin(t*2+k*5),start.y+k*3,start.z);
        mist.scale.setScalar(.16+.48*k);mist.material.opacity=.34*Math.sin(k*Math.PI);
      }

      scene.fog.color.setRGB(.11 + mood * .1, .13, .32 + mood * .12);
      for (const m of snowLayers) { m.uniforms.uTime.value = t; m.uniforms.uPx.value = px; }
      windowM.emissiveIntensity = 1.15 + Math.sin(t * 1.1) * .25 + power;
      bulbs.forEach((b, i) => { b.material.emissiveIntensity = 1 + Math.pow(.5+.5*Math.cos(t*4-i*.7),4)*(3+power*4); });
      treeBulbs.forEach((b, i) => { b.material.emissiveIntensity = 1 + Math.max(0, Math.sin(t * 2.4 + i)) * 1.6; });
    },
  };
}
