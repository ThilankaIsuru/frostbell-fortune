// Publication media renderer (Studio tile editor inputs + finished compositions).
// ?kind=bg|fg|tile|cover  — rendered from the game's own scene and models.
import * as THREE from 'three';
import { createRenderer } from '../src/scene/renderer.js';
import { createBackground } from '../src/scene/background.js';
import { ornament, symbolInstance, text3D } from '../src/scene/models.js';
import { createMascot } from '../src/scene/mascot.js';
import { toon, ink } from '../src/scene/ink.js';
import { mat } from '../src/scene/materials.js';
const kind = new URLSearchParams(location.search).get('kind') || 'bg';
const canvas = document.querySelector('canvas');
const R = createRenderer(canvas, 'high'); const { scene, camera } = R;
R.renderer.toneMappingExposure = kind === 'fg' ? 1.05 : 1.25;
R.bloom.strength = .5;
if (kind !== 'fg') { const w = createBackground(scene, 'high'); w.setFreeSpins(true); for (let i = 0; i < 60; i++) w.update(8 + i * .05, .05, 1); scene.fog.density = .008; }
else scene.background = null;
const hero = new THREE.Group(); scene.add(hero);
if (kind !== 'bg') {
  const bj = createMascot(); bj.play('cheer'); for (let i = 0; i < 28; i++) bj.update(.02); bj.root.scale.setScalar(1.25); bj.root.position.set(0, -2.6, 0); bj.root.rotation.y = -.25; hero.add(bj.root);
  [[100, -1.9, 1.2, .6, 1.25], [25, 1.9, 1.6, .4, 1.0], [10, -2.1, -1.4, .9, .8], [50, 2.0, -1.2, .2, .9]].forEach(([v, x, y, z, s]) => { const o = ornament(v, { labelled: false }); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = x * .2; hero.add(o); });
  const st = symbolInstance(8); st.position.set(-1.2, -2.2, 1.2); st.scale.setScalar(.9); hero.add(st); const gb = symbolInstance(5); gb.position.set(1.3, -2.3, 1.2); gb.scale.setScalar(.9); hero.add(gb);
  const sl = symbolInstance(9); sl.position.set(-1.9, .9, -.8); sl.scale.setScalar(.75); sl.rotation.y = .4; if (kind === "cover") hero.add(sl);
}
if (kind === 'tile' || kind === 'cover') {
  const t = ink(text3D('FROSTBELL', { material: toon(0x86d8ff, { rim: .3 }), edge: toon(0x1f5fc0), depth: .32 }), { thick: .0045 });
  const t2 = ink(text3D('FORTUNE', { material: toon(0xffd23f, { rim: .2 }), edge: toon(0xb06d06), depth: .14 }), { thick: .002 }); t2.scale.setScalar(.5);
  const g = new THREE.Group(); g.add(t); t2.position.y = -.85; g.add(t2); scene.add(g);
  if (kind === 'tile') { g.scale.setScalar(.62); g.position.set(0, -2.05, 1.5); hero.position.set(0, .85, 0); hero.scale.setScalar(.88); }
  else { g.scale.setScalar(.78); g.position.set(-2.55, .15, 1.5); hero.position.set(2.7, 0, 0); hero.scale.setScalar(1.02); }
}
const W = innerWidth, H = innerHeight;
camera.fov = 30; R.resize(W, H);
if (kind === 'bg') { camera.position.set(0, -2, 16); camera.lookAt(0, 1.5, -40); }
else { camera.position.set(0, 0, 13); camera.lookAt(0, 0, 0); }
R.render(); R.render();
window.__ready = true;
