// Dev page: renders every symbol model in a grid for visual review (tools/capture.mjs screenshots it).
import * as THREE from 'three';
import { createRenderer } from '../src/scene/renderer.js';
import { symbolInstance, heroBell, text3D, boardFrame } from '../src/scene/models.js';
const canvas = document.querySelector('canvas');
const R = createRenderer(canvas, 'high');
R.scene.background = new THREE.Color(0x0a1530);
const codes = [0,1,2,3,4,5,6,7,8,9,1002,1005,1010,1025,1050,1100];
codes.forEach((c, i) => { const o = symbolInstance(c); o.position.set((i % 6 - 2.5) * 1.05, 1.6 - Math.floor(i / 6) * 1.1, 0); o.rotation.y = Number(new URLSearchParams(location.search).get('ry') || 0); R.scene.add(o); });
const b = heroBell(); b.position.set(2.6, -.6, 0); b.scale.setScalar(.9); R.scene.add(b);
const t = text3D('FROSTBELL'); t.scale.setScalar(.45); t.position.set(-1.1, -1.75, 0); R.scene.add(t);
R.camera.position.set(0, 0, 13); R.camera.lookAt(0, 0, 0);
R.resize(innerWidth, innerHeight); R.render();
window.__ready = true;
