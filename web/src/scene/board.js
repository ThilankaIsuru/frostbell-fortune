// 6×5 board: symbol placement and every board motion (spin-out, weighted drop-in with landing
// squash, anticipation, win highlight, burst, gravity collapse + refill, ornament pulses).
// The board only displays boards it is given; it never decides what lands.
import {rig} from './performance.js';
import * as THREE from 'three';
import { clock, Ease } from '../core/anim.js';
import { symbolInstance, boardFrame, garland as garlandFn } from './models.js';
import { symbolClip, clipMaterials, tex } from './materials.js';

export const COLS = 6, ROWS = 5, CELL = 1;
export const cellPos = (c, r) => new THREE.Vector3((c - (COLS - 1) / 2) * CELL, ((ROWS - 1) / 2 - r) * CELL, 0);
const SYMBOL_SCALE = .884;
const WIN_COLORS = [0x5cff8f, 0xff6b6b, 0xff9fb0, 0x6dffb6, 0xffb26b, 0x7fb0ff, 0xb8f0ff, 0xffd36b, 0xfff0a0, 0xffd27a];

export function createBoard(scene, { fx, sfx, quality, reducedMotion }) {
  const root = new THREE.Group(); scene.add(root);
  const W = COLS * CELL, H = ROWS * CELL;
  symbolClip.length = 0;
  symbolClip.push(new THREE.Plane(new THREE.Vector3(0, -1, 0), H / 2 + .06), new THREE.Plane(new THREE.Vector3(0, 1, 0), H / 2 + .06));

  // frosted glass panel with column dividers
  const panelU = { uTime: { value: 0 }, uFrost: { value: tex.frost() }, uGlow: { value: 0 }, uFree: { value: 0 } };
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(W + .1, H + .1), new THREE.ShaderMaterial({
    uniforms: panelU,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime, uGlow, uFree; uniform sampler2D uFrost; varying vec2 vUv;
      void main(){
        vec3 top = mix(vec3(.05,.115,.24), vec3(.07,.02,.12), uFree), bot = mix(vec3(.009,.028,.096), vec3(.02,.006,.04), uFree);
        vec3 c = mix(bot, top, vUv.y);
        vec2 cell = fract(vUv*vec2(6.,5.)) - .5; vec2 q = abs(cell) - vec2(.43); float rr = length(max(q,0.)) - .05;
        float tile = 1.-smoothstep(-.01,.01,rr);
        c = mix(c*.55, c*1.35 + vec3(.01,.02,.05), tile);
        c += vec3(.25,.45,.9)*(1.-smoothstep(-.03,.0,rr))*smoothstep(-.06,-.03,rr)*.08;
        c += texture2D(uFrost, vUv*1.4).rgb*.05;
        vec2 e = min(vUv, 1.-vUv); float edge = 1.-smoothstep(.0,.06,min(e.x*1.2,e.y));
        c += vec3(.25,.4,.7)*edge*.08;
        c += vec3(.5,.35,.12)*uGlow*.05*(1.-vUv.y*.5);
        float shimmer=fract(uTime*.127)*2.6-.62-vUv.x-.34*vUv.y;
        c+=vec3(.105,.17,.19)*exp(-104.*shimmer*shimmer)*tile;
        gl_FragColor = vec4(c, 1.);
      }` }));
  panel.position.z = -.55; root.add(panel);
  const frame = boardFrame(W, H); frame.position.z = -.2; root.add(frame);
  const top = garlandFn([new THREE.Vector3(-W / 2 - .45, H / 2 + .42, .35), new THREE.Vector3(-W / 4, H / 2 + .28, .5), new THREE.Vector3(0, H / 2 + .36, .5), new THREE.Vector3(W / 4, H / 2 + .28, .5), new THREE.Vector3(W / 2 + .45, H / 2 + .42, .35)], { bulbs: 16 });
  root.add(top);

  // Inlaid brass rails and chasing pin lights, using shared geometry.
  const brass=new THREE.MeshStandardMaterial({color:0xffb82f,metalness:.67,roughness:.22});
  const jewels=[],pin=new THREE.SphereGeometry(.036,8,6);
  for(const sign of [-1,1]){
    for(const axis of [0,1]){
      const rail=new THREE.Mesh(new THREE.BoxGeometry(axis?6.15:.038,axis?.038:5.12,.044),brass);
      rail.position.set(axis?0:3.076*sign,axis?2.576*sign:0,.088);root.add(rail);
    }
    for(let i=0;i<11;i++){
      const lamp=new THREE.Mesh(pin,new THREE.MeshBasicMaterial({color:0xffde89}));
      lamp.position.set(3.21*sign,(i-5)*.45,.128);root.add(lamp);jewels.push(lamp);
    }
  }
  // per-cell win tiles
  const tileGeo = new THREE.PlaneGeometry(.98, .98);
  const tiles = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    const m = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, map: tileTexture() });
    const t = new THREE.Mesh(tileGeo, m); t.position.copy(cellPos(c, r)); t.position.z = -.45; root.add(t); tiles.push(t);
  }
  const tileAt = (c, r) => tiles[c * ROWS + r];

  let grid = Array.from({ length: COLS }, () => Array(ROWS).fill(null));   // {obj, code}
  const make = (code) => { const o = symbolInstance(code); clipMaterials(o); o.scale.setScalar(SYMBOL_SCALE); o.userData.phase = Math.random() * 6.28; o.userData.restY=o.children[0].position.y; o.pose=rig(o,code); root.add(o); return o; };
  const remove = (cell) => { if (cell) root.remove(cell.obj); };

  // The attention beat travels through premium symbols, one at a time.
  let t=0, glowLevel=0, focus=null, next=1, cursor=0, playing=false;
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({
    color:0x060827, transparent:true, depthWrite:false, opacity:0
  }));
  shade.position.z=.46;shade.renderOrder=9;shade.visible=false;root.add(shade);
  function dim(level){
    shade.visible=level>0;shade.material.opacity=level;
  }
  clock.onFrame(dt=>{
    const still=reducedMotion();
    if(!still)t+=dt;
    panelU.uTime.value=t;panelU.uGlow.value+=(glowLevel-panelU.uGlow.value)*Math.min(1,dt*4);
    if(!still && !playing && t>=next){
      const options=api.cellsWith(s=>s>=0);
      focus=options.length?options[(cursor++ * 7)%options.length].cell:null;
      next=t+1.28;
    }
    for(const col of grid)for(const cell of col){
      if(!cell||cell.busy)continue;
      const o=cell.obj,p=o.userData.phase;
      const beat=still||playing||cell!==focus?0:Math.min(1,(t-next+1.28)/1.12);
      o.pose(Math.max(0,beat),.89,still?0:t+p);
      if(still&&cell.code>=1000)o.scale.setScalar(.964);
      if(!still){
        o.rotation.y+=Math.sin(t*.9+p)*(cell.code>=1000?.085:.14);
        o.rotation.z+=Math.sin(t*1.19+p*1.7)*(cell.code>=1000?.125:.054);
        const bob=cell.code>=1000?.055:cell.code>=5?.027:.015;
        o.children[0].position.y+=Math.sin(t*2.16+p)*bob;
        if(cell.code>=1000)o.scale.setScalar(.964+.065*Math.sin(t*3+p));
      }
    }
    jewels.forEach((j,i)=>{
      const light=Math.pow(.5+.5*Math.cos((i%11)*.66+t*(playing?6:2.8)),4);
      j.scale.setScalar(.86+light*.55);
      j.material.color.setRGB(.47+light*2+glowLevel,.16+light*1.22+glowLevel*.64,.025+light*.51);
    });
    top.userData.bulbs.forEach((b,i)=>{b.material.emissiveIntensity=1.6+Math.max(0,Math.sin(t*2.2+i*1.3))*1.6;});
  });

  function landSquash(o, delay = 0, strength = 1) {
    const s = SYMBOL_SCALE;
    return clock.tween({ duration: .2, delay, ease: Ease.linear, update: (e, k) => {
      const w = Math.sin(k * Math.PI*1.8) * Math.sin(k*Math.PI) * .21 * strength * (1 - k * .4);
      o.scale.set(s * (1 + w * .6), s * (1 - w), s * (1 + w * .6));
    } });
  }

  const api = {
    welcome(){
      if(reducedMotion())return;
      // Only animate the decorative board. A spin immediately takes ownership of its cells.
      grid.forEach((col,c)=>col.forEach((cell,r)=>{
        const o=cell.obj;
        o.scale.setScalar(.001);
        clock.tween({delay:(c+r)*.052,duration:.58,ease:Ease.outBack,update:e=>{
          if(!playing&&!cell.busy&&grid[c]?.[r]===cell)o.scale.setScalar(SYMBOL_SCALE*Math.max(.001,e));
        }});
      }));
    },
    playing(on){if(on)for(const col of grid)for(const cell of col)if(cell)cell.obj.scale.setScalar(SYMBOL_SCALE);playing=on;focus=null;next=t+1.25;},
    root, grid: () => grid, panelUniforms: panelU,
    setFreeSpinsLook(on) { panelU.uFree.value = on ? 1 : 0; },
    /** Place a board instantly (initial state, resume, reduced motion). */
    set(board) {
      for (const col of grid) for (const cell of col) remove(cell);
      grid = board.map((col, c) => col.map((code, r) => { const o = make(code); o.position.copy(cellPos(c, r)); return { obj: o, code }; }));
    },
    /** Old board falls out of the frame. */
    async spinOut() {
      if(reducedMotion()){api.set([]);return;}
      const jobs = [];
      grid.forEach((col, c) => col.forEach((cell, r) => {
        if (!cell) return; cell.busy = true; const o = cell.obj, y0 = o.position.y;
        jobs.push(clock.tween({ duration: .3, delay: c * .035 + (ROWS - 1 - r) * .012, ease: Ease.inQuad, update: e => { o.position.y = y0 - e * (H + 1.5)+.23*Math.sin(Math.PI*Math.sqrt(e)*1.3);o.rotation.x=-e*2.2;o.rotation.z=e*(c%2?-.6:.6); }, complete: () => root.remove(o) }));
      }));
      grid = Array.from({ length: COLS }, () => Array(ROWS).fill(null));
      await Promise.all(jobs);
    },
    /** New board drops in column by column. `anticipate(c)` returns extra hold seconds before column c. */
    async dropIn(board, { anticipate = () => 0, onLand = () => {} } = {}) {
      let delay = 0; const jobs = [];
      for (let c = 0; c < COLS; c++) {
        const extra = anticipate(c, board);
        if (extra > 0) {
          await clock.wait(delay); delay = 0;
          api.anticipation(c, true); sfx('anticipation');
          await clock.wait(extra); api.anticipation(c, false);
        }
        const colDelay = delay;
        for (let r = ROWS - 1; r >= 0; r--) {
          const code = board[c][r], o = make(code), dest = cellPos(c, r);
          const startY = dest.y + H + .8 + (ROWS - 1 - r) * .06;
          o.position.set(dest.x, startY, 0); grid[c][r] = { obj: o, code, busy: true };
          const d = colDelay + (ROWS - 1 - r) * .028;
          jobs.push(clock.tween({ duration: .34, delay: d, ease: Ease.inQuad, update: e => { o.rotation.x=(1-e)*1.28;o.rotation.y=(1-e)*(c%2?-1.45:1.45);o.position.y = startY + (dest.y - startY) * e; o.scale.set(SYMBOL_SCALE * (1 - e * .08), SYMBOL_SCALE * (1 + e * .14), SYMBOL_SCALE); },
          }).then(()=>landSquash(o,0,code>=5?1.35:1)).then(()=>{
            const cell=grid[c][r]; if(cell?.obj===o){
              cell.busy=false;
              if(code>=1000&&!reducedMotion()){
                const p=dest.clone();p.y+=.265;p.x-=.13;fx.burst(p,0xfff0bf,5,.62);
              }
            }
          }));
        }
        jobs.push(clock.wait(colDelay + .34).then(() => onLand(c, board[c])));
        delay += .11;
      }
      await Promise.all(jobs);

    },
    anticipation(c, on) {
      for (let r = 0; r < ROWS; r++) { const m = tileAt(c, r).material; m.color.set(0x8fd2ff); clock.tween({ duration: .25, update: e => { m.opacity = on ? e * .55 : (1 - e) * .55; } }); }
    },
    cellsWith(pred) { const out = []; grid.forEach((col, c) => col.forEach((cell, r) => { if (cell && pred(cell.code)) out.push({ c, r, cell }); })); return out; },
    centroid(cells) { const v = new THREE.Vector3(); cells.forEach(({ c, r }) => v.add(cellPos(c, r))); return v.divideScalar(Math.max(1, cells.length)); },
    /** Glow + pulse every symbol whose code is in `codes`. */
    async highlight(codes, hold = .62) {
      const cells = api.cellsWith(code => codes.has(code)); glowLevel = 1;
      const still=reducedMotion();
      await Promise.all(cells.map(({c,r,cell})=>{
        const o=cell.obj,tile=tileAt(c,r),m=tile.material;
        tile.position.z=.49;tile.renderOrder=10;
        cell.busy=true;m.color.set(0xffda70);
        const delay=still?0:hold*.19*(c+r*.45)/6.8;
        return clock.tween({duration:hold-delay,delay,ease:Ease.linear,update:k=>{
          m.opacity=.95*Math.min(1,k*5);
          if(!still){
            o.pose(k,1.16,t);
            o.position.z+=.79*Math.min(1,k*8);
            o.scale.setScalar(SYMBOL_SCALE*(1+(cell.code===5?.03:.167)*Math.sin(Math.PI*k)+.09*Math.sin(Math.PI*k*3)*Math.sin(k*Math.PI)+.055*k));
          }
        }});
      }).concat(clock.tween({duration:hold,update:x=>{if(!still)dim(.76*Math.min(1,x*3));}})));
      return cells;
    },
    /** Winning symbols pop into sparkles and leave empty cells. */
    async burst(codes) {
      const cells = api.cellsWith(code => codes.has(code));
      const still=reducedMotion();
      clock.tween({duration:.24,update:e=>dim(still?0:.76*(1-e))});
      await Promise.all(cells.map(({ c, r, cell }, i) => {
        const o = cell.obj, m = tileAt(c, r).material, at = cellPos(c, r);
        return clock.tween({ duration: still?.08:.31, delay: still?0:i * .008, ease: Ease.inCubic, update: e => { if(!still){o.scale.setScalar(SYMBOL_SCALE * (1.018 + .12*Math.sin(Math.PI*Math.sqrt(e))) * (1-e)); o.rotation.y=(c%2?-1:1)*e*4.8;o.rotation.z=e*1.5;} m.opacity = .95 * (1 - e); },
          complete: () => { tileAt(c,r).position.z=-.45;root.remove(o); if(!still)fx.burst(at, WIN_COLORS[cell.code] || 0xffe6a0, quality === 'high' ? 22 : 12); } }).then(() => { grid[c][r] = null; });
      }));
      glowLevel = 0;
    },
    /** Survivors fall; refill (top-first per column, as in the book) drops in. */
    async collapse(fresh) {
      if(reducedMotion()){api.set(grid.map((col,c)=>fresh[c].concat(col.filter(Boolean).map(cell=>cell.code))));return;}
      const jobs = [];
      for (let c = 0; c < COLS; c++) {
        const survivors = grid[c].filter(Boolean); const k = ROWS - survivors.length;
        if (fresh[c].length !== k) throw Error('refill does not match cleared cells');
        const col = Array(ROWS).fill(null);
        survivors.forEach((cell, i) => {
          const r = k + i, o = cell.obj, y0 = o.position.y, y1 = cellPos(c, r).y; col[r] = cell;
          if (Math.abs(y0 - y1) > 1e-3) { cell.busy = true; const dist = y0 - y1;
            jobs.push(clock.tween({ duration: .16 + Math.sqrt(dist) * .1, delay: c * .03, ease: Ease.inQuad, update: e => { o.position.y = y0 - dist * e; } }).then(()=>landSquash(o,0,.7)).then(()=>{cell.busy=false;})); }
        });
        fresh[c].forEach((code, r) => {
          const o = make(code), dest = cellPos(c, r), y0 = (ROWS / 2) * CELL + .7 + (k - r) * CELL;
          o.position.set(dest.x, y0, 0); const cell = { obj: o, code, busy: true }; col[r] = cell;
          jobs.push(clock.tween({ duration: .3, delay: .1 + c * .04 + (k - 1 - r) * .03, ease: Ease.inQuad, update: e => { o.position.y = y0 + (dest.y - y0) * e; } }).then(()=>landSquash(o,0,.8)).then(()=>{cell.busy=false;}));
        });
        grid[c] = col;
      }
      if (jobs.length) sfx('refill');
      await Promise.all(jobs);
      await clock.wait(.06);
    },
    /** Pulse one cell (ornament collection, scatter celebration). */
    pulse(c, r, { scale = 1.35, dur = .45, color } = {}) {
      const cell = grid[c][r]; if (!cell) return Promise.resolve();
      const o = cell.obj, m = tileAt(c, r).material; cell.busy = true; if (color) m.color.set(color);
      return clock.tween({ duration: dur, ease: Ease.linear, update: (e, k) => {
        const w=Math.sin(k*Math.PI);
        if(!reducedMotion()){o.pose(k,1.16,t);o.scale.setScalar(SYMBOL_SCALE*(1+(scale-1)*w));} m.opacity = w * .9;
      }, complete: () => { cell.busy = false; o.scale.setScalar(SYMBOL_SCALE); m.opacity = 0; } });
    },
    worldOf(c, r) { return cellPos(c, r).clone().applyMatrix4(root.matrixWorld); },
  };
  return api;
}

function tileTexture() {
  if (tileTexture.t) return tileTexture.t;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.55, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 5; g.beginPath(); g.roundRect(8, 8, 112, 112, 18); g.stroke();
  tileTexture.t = new THREE.CanvasTexture(c); tileTexture.t.colorSpace = THREE.SRGBColorSpace; return tileTexture.t;
}
