// Stage: composes renderer, world, board, hero bell, 3D logo, free-spin multiplier ornament and
// 3D celebration titles; owns the responsive camera layout and the render loop.
import * as THREE from 'three';
import { clock, Ease } from '../core/anim.js';
import { createRenderer } from './renderer.js';
import { createBackground } from './background.js';
import { createBoard } from './board.js';
import { createFX } from './fx.js';
import { text3D, ornament, symbolInstance, warmPrototypes } from './models.js';
import { createMascot } from './mascot.js';
import { toon, ink } from './ink.js';
import { mat, valueLabel } from './materials.js';

const FRAME_W = 6.86, FRAME_H = 5.86;           // board frame outer size in world units

export function createStage(canvas, { quality, sfx, reducedMotion }) {
  const R = createRenderer(canvas, quality);
  const { scene, camera } = R;
  const world = createBackground(scene, quality);
  const fx = createFX(scene, clock);
  const board = createBoard(scene, { fx, sfx, quality, reducedMotion });

  // hero: Bjorn the bell-ringer, standing to the right of the board
  const hero = new THREE.Group(); scene.add(hero);
  const mascot = createMascot(); hero.add(mascot.root);
  let ringCb = null;

  // 3D logo: icy outlined title with snow caps, gold FORTUNE ribbon and bells
  const logo = new THREE.Group(); scene.add(logo);
  const iceFace = toon(0x86d8ff, { rim: .3, steps: [120, 180, 220, 240] }), iceSide = toon(0x1f5fc0, { rim: .1 });
  const l1 = text3D('FROSTBELL', { material: iceFace, edge: iceSide, depth: .32, tracking: .02 }); l1.position.y = .42; logo.add(l1);
  const snowM = toon(0xffffff, { rim: .2, steps: [160, 210, 240, 255] });
  l1.children.forEach((g, i) => { const b = new THREE.Box3().setFromObject(g); const w = b.max.x - b.min.x; for (let k = 0; k < 2; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), snowM); s.scale.set(w * .32, .09, .14); s.position.set((b.min.x + b.max.x) / 2 + (k - .5) * w * .3, b.max.y - .01, .14); l1.add(s); } });
  const ribShape = new THREE.Shape(); ribShape.moveTo(-2.2, -.3); ribShape.lineTo(2.2, -.3); ribShape.lineTo(1.95, 0); ribShape.lineTo(2.2, .3); ribShape.lineTo(-2.2, .3); ribShape.lineTo(-1.95, 0); ribShape.closePath();
  const ribbon = new THREE.Mesh(new THREE.ExtrudeGeometry(ribShape, { depth: .12, bevelEnabled: true, bevelThickness: .04, bevelSize: .03, bevelSegments: 2 }), toon(0xd8213a, { rim: .35 })); ribbon.position.set(0, -.5, -.1); logo.add(ribbon);
  const l2 = text3D('FORTUNE', { material: toon(0xffd23f, { rim: .2 }), edge: toon(0xb06d06), depth: .14, tracking: .1 }); l2.scale.setScalar(.48); l2.position.set(0, -.5, .1); logo.add(l2);
  const logoBell = symbolInstance(7); logoBell.scale.setScalar(1); logoBell.position.set(-l1.userData.width / 2 - .55, .35, .1); logo.add(logoBell);
  const logoBell2 = symbolInstance(7); logoBell2.scale.setScalar(1); logoBell2.position.set(l1.userData.width / 2 + .55, .35, .1); logo.add(logoBell2);
  ink(l1, { thick: .0045 }); ink(ribbon, { thick: .004 }); ink(l2, { thick: .0018 });
  const glints=[[-.37,.72],[.26,.91],[.06,-.28]].map(([x,y])=>{
    const star=new THREE.Group();logo.add(star);star.position.set(x*l1.userData.width,y,.58);star.visible=false;
    for(let i=0;i<2;i++){
      const beam=new THREE.Mesh(new THREE.OctahedronGeometry(1),new THREE.MeshBasicMaterial({color:0xfff2bc}));
      beam.scale.set(.14,1,.08);beam.rotation.z=i*Math.PI/2;star.add(beam);
    }
    return star;
  });
  const logoW = l1.userData.width + 2.4;

  // free-spin multiplier ornament (left of board)
  const meter = new THREE.Group(); meter.visible = false; scene.add(meter);
  let meterOrn = null, meterValue = -1;
  function setMeter(v) {
    if (v === meterValue) return; meterValue = v;
    if(meterOrn){
      meter.remove(meterOrn);
      // The tier materials and label textures are shared. Release only per-instance allocations.
      meterOrn.traverse(n=>{if(n.geometry)n.geometry.dispose();});
      meterOrn.userData.label.material.dispose();
    }
    meterOrn = ornament(Math.max(2, v), { labelled: false }); meterOrn.scale.setScalar(2.1); meter.add(meterOrn); meter.updateMatrixWorld(true);
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .75), new THREE.MeshBasicMaterial({ map: valueLabel(v?'×'+v:'—',{w:512,h:256}), transparent: true, depthWrite: false, toneMapped: false }));
    meterOrn.updateMatrixWorld(true); const glass = meterOrn.getObjectByName('glass'); const gc = glass.getWorldPosition(new THREE.Vector3()); meterOrn.worldToLocal(gc);
    lbl.scale.setScalar(.72); lbl.position.set(gc.x, gc.y - .03, gc.z + .42); lbl.renderOrder = 5; meterOrn.add(lbl); meterOrn.userData.label = lbl;
  }

  // celebration titles + scene dimmer
  const dimmer = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: 0x000008, transparent: true, opacity: 0, depthWrite: false }));
  dimmer.position.z = 2.2; dimmer.renderOrder = 30; scene.add(dimmer);
  const titleMat = new THREE.MeshPhysicalMaterial({ color: 0xffd04a, metalness: 1, roughness: .15, emissive: 0xff8a1a, emissiveIntensity: .45 });
  const titleCache = new Map(); let title = null;
  const titleRoot = new THREE.Group(); titleRoot.position.z = 3.2; titleRoot.renderOrder = 31; scene.add(titleRoot);
  titleRoot.traverse(o => (o.renderOrder = 31));

  // layout
  const layout = { w: 1, h: 1, kind: 'landscape', board: { x: 0, y: 0, w: 1, h: 1 }, visH: 10, cam: new THREE.Vector3() };
  function pxToWorld(px, py) { const { w, h, visH, cam } = layout; return new THREE.Vector3(cam.x + (px - w / 2) / h * visH, cam.y - (py - h / 2) / h * visH, 0); }
  function worldToPx(v) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * layout.w, y: (1 - p.y) / 2 * layout.h }; }
  function doLayout(w, h) {
    const aspect = w / h; let kind, barH, logoH, bw, bh, cx, cy;
    const frameAspect = FRAME_W / FRAME_H;
    if (h < 330 || (w < 520 && aspect > 1)) {                  // popout / mini player
      kind = 'mini'; barH = Math.max(40, h * .17); logoH = 0;
      bh = Math.min(h - barH - 8, (w - 8) / frameAspect); bw = bh * frameAspect; cx = w / 2; cy = (h - barH) / 2;
    } else if (aspect >= 1.25) {
      kind = 'landscape'; barH = Math.min(96, Math.max(66, h * .1)); logoH = h * .078;
      bh = Math.min(h - barH - logoH - h * .03, w * .566 / frameAspect); bw = bh * frameAspect; cx = w * .467; cy = logoH + (h - barH - logoH) / 2 - h * .005;
    } else if (aspect >= .8) {
      kind = 'square'; barH = Math.min(150, Math.max(110, h * .16)); logoH = h * .11;
      bw = Math.min(w * .9, (h - barH - logoH - 16) * frameAspect); bh = bw / frameAspect; cx = w / 2; cy = logoH + (h - barH - logoH) / 2;
    } else {
      kind = 'portrait'; barH = Math.min(230, Math.max(176, h * .24)); logoH = h * .11;
      bw = w * .97; bh = bw / frameAspect; if (bh > h - barH - logoH - 40) { bh = h - barH - logoH - 40; bw = bh * frameAspect; }
      cx = w / 2; cy = Math.max(logoH + 70 + bh / 2, logoH + (h - barH - logoH) / 2 + 10);
    }
    const visH = FRAME_H * h / bh;
    const d = visH / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const camX = -(cx - w / 2) / h * visH, camY = (cy - h / 2) / h * visH;
    camera.position.set(camX, camY, d); camera.lookAt(camX, camY, 0);
    Object.assign(layout, { short: kind === 'landscape' && (h < 560 || (w - bw) / 2 < 230), w, h, kind, barH, logoH, visH, cam: new THREE.Vector3(camX, camY, 0), board: { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh } });
    // Keep the original 3D wordmark in the same column as Bjorn.
    logo.visible = kind !== 'mini';
    if (logo.visible) {
      const wide=kind==='landscape',margin=w-cx-bw/2;
      const ly=wide?h*.144:Math.min(logoH*.55,layout.board.y*.267);
      const lp = pxToWorld(wide?w-margin*.50:w/2, ly); const worldPerPx = visH / h;
      const maxW=(wide?margin*.89:w*.78)*worldPerPx; const maxH=(wide?h*.153:ly*1.55)*worldPerPx;
      logo.scale.setScalar(Math.min(maxW / logoW, maxH / 2.05)); logo.position.copy(lp); logo.position.y -= .12 * logo.scale.x;logo.userData.baseY=logo.position.y;logo.rotation.y=wide?-.16:0;
    }
    // hero bell to the right in landscape, small above-right in square layouts
    const sideSpace = (w - bw) / 2;
    hero.visible = (kind === 'landscape' && sideSpace > 108) || kind === 'portrait' || kind === 'square';
    if (kind === 'landscape') { const wpp = visH / h; const sc = Math.min(bh * .68 * wpp / 3.6, (w-cx-bw/2) * wpp * .515 / 2.2); const hp = pxToWorld(cx + bw / 2 + (w-cx-bw/2) * .432, cy + bh / 2 - 17); hero.position.set(hp.x, hp.y, .4); hero.scale.setScalar(sc); hero.rotation.y = -.22; }
    else if (hero.visible) { const wpp = visH / h; const sc = Math.max(0,layout.board.y*.49-6)*wpp/3.6; const hp = pxToWorld(w*.5, layout.board.y-9); hero.position.set(hp.x, hp.y, .8); hero.scale.setScalar(sc); hero.rotation.y = -.08; }
    // meter: left of board (landscape) or above-left (others)
    if (kind === 'landscape') { const mp = pxToWorld(layout.board.x*.5, cy + bh * .24); meter.position.copy(mp); meter.scale.setScalar(Math.min(1, layout.board.x / h * visH / 3)); }
    else { const mp = pxToWorld(w*.825, layout.board.y - (kind === 'mini' ? 0 : 37)); meter.position.copy(mp); meter.position.z = .6; meter.scale.setScalar(kind === 'mini' ? .4 : 24*visH/h); }
    R.resize(w, h); fx.setPixelRatio(R.renderer.getPixelRatio());
    return layout;
  }

  let elapsed = 0, last = performance.now(), running = true, frameBudget = 0;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; elapsed += dt;
    clock.tick(dt);
    if(!reducedMotion()||!frameBudget){frameBudget=1;
    world.update(elapsed, dt, R.renderer.getPixelRatio());
    mascot.update(dt*Math.min(2,clock.speed),k=>{
      if(!hero.visible)return;
      ringCb?.(k);
      const at=mascot.bell.getWorldPosition(new THREE.Vector3());
      fx.burst(at,0xffda53,19,1.66);
      world.surge(k);
    });
    if(logo.visible){
      logo.rotation.z=.032*Math.sin(elapsed*1.1);
      logo.position.y=logo.userData.baseY+Math.sin(elapsed*1.6)*logo.scale.x*.066;
      if(hero.visible&&layout.kind==='landscape'){
        const beat=(elapsed%5)/5;
        for(let i=0;i<glints.length;i++){
          const a=glints[i],k=(beat+i*.32)%1;
          a.visible=k<.22;
          a.rotation.z=k*6;
          a.scale.setScalar(.002+.31*Math.sin(Math.PI*Math.min(1,k/.22)));
        }
      }else glints.forEach(g=>g.visible=false);
    }
    logoBell.rotation.z = Math.sin(elapsed * 1.3) * .12; logoBell2.rotation.z = -Math.sin(elapsed * 1.3 + .4) * .12;
    if (meter.visible && meterOrn) { meterOrn.rotation.y = Math.sin(elapsed * .7) * .25; meterOrn.position.y = Math.sin(elapsed * 1.1) * .05; }
    if (title) { title.rotation.y = Math.sin(elapsed * 1.1) * .12; }
    }
    R.render();
    requestAnimationFrame(frame);
  }

  const stage = {
    R, scene, camera, board, fx, world, layout, doLayout, worldToPx, pxToWorld,
    start() { last = performance.now(); requestAnimationFrame(frame); },
    act(name){if(!reducedMotion())mascot.play(name);},
    watch(x){mascot.watch(x);},
    charge(v){if(!reducedMotion())world.surge(v);},
    bellPoint(){return hero.visible?worldToPx(mascot.bell.getWorldPosition(new THREE.Vector3())):null;},
    ringBell(strength = 1) { mascot.play(strength >= 1.4 ? 'big' : strength >= 1 ? 'cheer' : strength >= .5 ? 'ring' : 'surprise', strength); },
    onMascotRing(fn) { ringCb = fn; },
    anticipate(on) { mascot.play(on ? 'anticipate' : 'calm'); },
    showMeter(v) { meter.visible = true; setMeter(v); },
    async bumpMeter(v) {
      setMeter(v); const o = meterOrn; if (!o) return;
      if(reducedMotion())return;
      await clock.tween({ duration: .32, ease: Ease.linear, update: (e, k) => o.scale.setScalar(2.1 * (1 + Math.sin(k * Math.PI) * .25)) });
    },
    hideMeter() { meter.visible = false; meterValue = -1; },
    meterWorld() { return meter.getWorldPosition(new THREE.Vector3()); },
    bannerWorld() { return new THREE.Vector3(0, FRAME_H / 2 - .25, .5); },
    setFreeSpinsMood(on) { world.setFreeSpins(on); board.setFreeSpinsLook(on); },
    async showTitle(text, { scale = 1, y = .9, color } = {}) {
      stage.hideTitle(true);
      if (!titleCache.has(text)) titleCache.set(text, ink(text3D(text, { material: titleMat, edge: toon(0xb0420a, { rim: .2 }), depth: .34 }), { thick: .005 }));
      title = titleCache.get(text); title.rotation.set(0, 0, 0);
      const s = Math.min(1.05, 6.4 / title.userData.width) * scale; titleRoot.add(title); title.position.set(0, y, 0);
      titleMat.emissive.set(color || 0xff9a2a);
      clock.tween({ duration: .35, update: e => { dimmer.material.opacity = e * .55; } });
      await clock.tween({ duration: .55, ease: Ease.outBack, update: e => { title.scale.setScalar(s * Math.max(.01, e)); title.rotation.x = (1 - e) * -1.2; } });
    },
    hideTitle(instant) {
      const t = title; title = null;
      if (!t) { if (instant) dimmer.material.opacity = 0; else clock.tween({ duration: .3, update: e => { dimmer.material.opacity = Math.min(dimmer.material.opacity, .55 * (1 - e)); } }); return; }
      if (instant) { titleRoot.remove(t); dimmer.material.opacity = 0; return; }
      const s0 = t.scale.x;
      clock.tween({ duration: .3, update: e => { t.scale.setScalar(s0 * (1 - e) + .001); dimmer.material.opacity = .55 * (1 - e); }, complete: () => titleRoot.remove(t) });
    },
    pulseTitle() { if (!title) return; const t = title, s0 = t.scale.x; clock.tween({ duration: .35, ease: Ease.linear, update: (e, k) => t.scale.setScalar(s0 * (1 + Math.sin(k * Math.PI) * .12)) }); },
    /** Renders an object to a transparent PNG data URL (paytable / feature cards). */
    snapshot(obj, size = 160, { rotY = -.25, dist = 2.3 } = {}) {
      const r = R.renderer, prevBg = scene.background;
      const snapScene = new THREE.Scene(); snapScene.environment = scene.environment;
      snapScene.add(new THREE.DirectionalLight(0xfff1dc, 1.6).translateX(-3).translateY(6).translateZ(9));
      snapScene.add(new THREE.HemisphereLight(0x8fb6ff, 0x1a0f08, .5));
      const o = obj.clone(true); o.rotation.y = rotY; snapScene.add(o);
      const cam = new THREE.PerspectiveCamera(28, 1, .1, 50); cam.position.set(0, 0, dist); cam.lookAt(0, 0, 0);
      const out = document.createElement('canvas'); out.width = out.height = size;
      const pr = r.getPixelRatio(); const vp = new THREE.Vector4(); r.getViewport(vp);
      r.setPixelRatio(1); const cs = r.getSize(new THREE.Vector2());
      r.setSize(size,size,false); r.setScissorTest(true); r.setScissor(0, 0, size, size); r.setViewport(0, 0, size, size);
      r.setClearColor(0x000000, 0); r.clear(); r.render(snapScene, cam);
      out.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - size, size, size, 0, 0, size, size);
      r.setScissorTest(false); r.setSize(cs.x,cs.y,false); r.setPixelRatio(pr);r.setViewport(vp); r.setClearColor(0x000000, 1);
      return out.toDataURL('image/png');
    },
    warm(values) { warmPrototypes(values); R.renderer.compile(scene, camera); },
    stop() { running = false; },
  };
  return stage;
}
