// Shared physically based materials and procedural textures for every Frostbell model.
// All textures are drawn at runtime on canvases from code in this file; there are no bitmap inputs.
import * as THREE from 'three';

const cache = new Map();
const once = (k, f) => (cache.has(k) ? cache.get(k) : (cache.set(k, f()), cache.get(k)));
export const symbolClip = [];               // clipping planes applied to board symbols (set by board.js)

function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}
function noise(ctx, w, h, amt, alpha = .08) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  let s = 1234567;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 16807) % 2147483647; const n = ((s / 2147483647) - .5) * amt;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0); ctx.globalAlpha = alpha;
}

export const tex = {
  giftDots: () => once('t-giftdots', () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd9de';
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const cx = x * 64 + (y % 2) * 32 + 16, cy = y * 64 + 32; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6 : 14; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.fill(); }
  }, { repeat: [1, 1] })),
  woodToon: () => once('t-woodtoon', () => canvasTex(512, 64, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) { g.strokeStyle = `rgba(120,60,20,${.18 + (i % 3) * .08})`; g.lineWidth = 2 + (i % 2); g.beginPath(); const y = 3 + i * 3.4; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * .03 + i) * 2.2); g.stroke(); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(110,50,15,.25)'; g.beginPath(); g.ellipse(40 + i * 85, 20 + (i % 3) * 12, 9, 4, 0, 0, 7); g.fill(); }
  }, { repeat: [3, 1] })),
  candy: () => once('t-candy', () => canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, w, h);
    for (let x = -h; x < w + h; x += 64) {
      g.fillStyle = '#c4122f'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 28, 0); g.lineTo(x + 28 + h, h); g.lineTo(x + h, h); g.fill();
      g.fillStyle = '#2f8f4e'; g.beginPath(); g.moveTo(x + 36, 0); g.lineTo(x + 42, 0); g.lineTo(x + 42 + h, h); g.lineTo(x + 36 + h, h); g.fill();
    }
  }, { repeat: [6, 1] })),
  knit: (base, accent) => once('t-knit' + base + accent, () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
      g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 7); g.lineTo(x + 8, y); g.stroke();
    }
    g.fillStyle = accent;
    for (let x = 4; x < w; x += 16) { g.beginPath(); g.arc(x, 64, 3.2, 0, 7); g.fill(); g.fillRect(x - 1, 54, 2, 20); g.fillRect(x - 10, 63, 20, 2); }
    g.fillRect(0, 40, w, 4); g.fillRect(0, 84, w, 4);
  }, { repeat: [2, 2] })),
  knitBump: () => once('t-knitb', () => canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
      const gr = g.createLinearGradient(x, y, x + 8, y + 8); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#333');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x + 2, y + 4, 2, 4, -.4, 0, 7); g.ellipse(x + 6, y + 4, 2, 4, .4, 0, 7); g.fill();
    }
  }, { repeat: [4, 4], srgb: false })),
  wrap: () => once('t-wrap', () => canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#173f9e'); gr.addColorStop(1, '#0d2a72');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,214,120,.75)'; g.lineWidth = 3; g.lineCap = 'round';
    const flake = (cx, cy, r) => { for (let a = 0; a < 6; a++) { const t = a * Math.PI / 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r); g.moveTo(cx + Math.cos(t) * r * .55, cy + Math.sin(t) * r * .55); g.lineTo(cx + Math.cos(t + .5) * r * .8, cy + Math.sin(t + .5) * r * .8); g.stroke(); } };
    flake(64, 64, 26); flake(192, 192, 26); g.lineWidth = 2; flake(192, 64, 12); flake(64, 192, 12);
  }, { repeat: [1, 1] })),
  fur: () => once('t-fur', () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const x = Math.random() * w, y = Math.random() * h; g.fillStyle = `rgba(${200 + Math.random() * 55 | 0},${200 + Math.random() * 50 | 0},${210 + Math.random() * 40 | 0},.6)`; g.beginPath(); g.arc(x, y, 1 + Math.random() * 2.5, 0, 7); g.fill(); }
  }, { repeat: [2, 1] })),
  cookie: () => once('t-cookie', () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#b06a2c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${90 + Math.random() * 60 | 0},${40 + Math.random() * 30 | 0},10,.35)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * 2.2, 0, 7); g.fill(); }
  }, { repeat: [3, 3] })),
  wood: () => once('t-wood', () => canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#5a2e17'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.strokeStyle = `rgba(${30 + Math.random() * 40 | 0},12,4,${.2 + Math.random() * .3})`; g.beginPath(); g.moveTo(0, y); for (let x = 0; x < w; x += 16) g.lineTo(x, y + Math.sin(x * .05 + y) * 1.5); g.stroke(); }
  }, { repeat: [2, 1] })),
  frost: () => once('t-frost', () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 6 + Math.random() * 30;
      g.strokeStyle = `rgba(190,225,255,${.05 + Math.random() * .12})`; g.lineWidth = 1;
      for (let a = 0; a < 6; a++) { const t = a * Math.PI / 3 + i; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); g.stroke(); }
    }
  })),
};

const physical = (k, p) => once(k, () => new THREE.MeshPhysicalMaterial(p));
const std = (k, p) => once(k, () => new THREE.MeshStandardMaterial(p));

export const mat = {
  gold: () => physical('gold', { color: 0xffc94a, metalness: 1, roughness: .16, envMapIntensity: 1.9, emissive: 0x4a2a00, emissiveIntensity: .35 }),
  goldSatin: () => physical('goldSatin', { color: 0xf3c46b, metalness: .85, roughness: .38, sheen: .6, sheenColor: 0xfff1c8 }),
  brass: () => physical('brass', { color: 0xf0b545, metalness: 1, roughness: .2, envMapIntensity: 1.8, emissive: 0x3a2000, emissiveIntensity: .3 }),
  antiqueBrass: () => physical('antiqueBrass', { color: 0xc58f3e, metalness: 1, roughness: .34, envMapIntensity: 1.1 }),
  darkBrass: () => physical('darkBrass', { color: 0x5b3a14, metalness: .9, roughness: .45 }),
  silver: () => physical('silver', { color: 0xe6eef7, metalness: 1, roughness: .16 }),
  ice: () => physical('ice', { color: 0x9fe7ff, metalness: 0, roughness: .04, clearcoat: 1, transparent: true, opacity: .9, emissive: 0x1b6fb8, emissiveIntensity: .45, flatShading: true }),
  ruby: () => physical('ruby', { color: 0xc2102c, metalness: .1, roughness: .12, clearcoat: 1, clearcoatRoughness: .05, emissive: 0x3a0008, emissiveIntensity: .5 }),
  berry: () => physical('berry', { color: 0xd3122a, roughness: .18, clearcoat: 1, clearcoatRoughness: .04, emissive: 0x2a0004 }),
  holly: () => physical('holly', { color: 0x1e7a3c, roughness: .32, clearcoat: .9, clearcoatRoughness: .2, sheen: .3, sheenColor: 0x9cffb0 }),
  hollyVein: () => physical('hollyVein', { color: 0x8fcf74, roughness: .4 }),
  velvetRed: () => physical('velvetRed', { color: 0x8c0c1d, roughness: .7, sheen: 1, sheenRoughness: .4, sheenColor: 0xff5a6a }),
  velvetGreen: () => physical('velvetGreen', { color: 0x0f5a35, roughness: .7, sheen: 1, sheenRoughness: .45, sheenColor: 0x7dffb6 }),
  knitRed: () => physical('knitRed', { map: tex.knit('#b3172b', '#f6efe2'), bumpMap: tex.knitBump(), bumpScale: 1.4, roughness: .85, sheen: .8, sheenColor: 0xff8a8a }),
  fur: () => physical('fur', { map: tex.fur(), color: 0xffffff, roughness: .95, sheen: 1, sheenColor: 0xffffff, bumpMap: tex.knitBump(), bumpScale: .6 }),
  candy: () => physical('candy', { map: tex.candy(), roughness: .12, clearcoat: 1, clearcoatRoughness: .02 }),
  cookie: () => physical('cookie', { map: tex.cookie(), roughness: .78, bumpMap: tex.cookie(), bumpScale: 2 }),
  icing: () => physical('icing', { color: 0xfffaf2, roughness: .35, clearcoat: .6, sheen: .4 }),
  wrap: () => physical('wrap', { map: tex.wrap(), roughness: .35, clearcoat: .7, clearcoatRoughness: .25 }),
  lacquerRed: () => physical('lacquerRed', { color: 0xb2102a, roughness: .18, clearcoat: 1, clearcoatRoughness: .03, metalness: .1 }),
  wood: () => physical('woodBase', { map: tex.wood(), roughness: .45, clearcoat: .8 }),
  snow: () => physical('snow', { color: 0xf4f9ff, roughness: .85, sheen: .5, sheenColor: 0xcfe8ff, emissive: 0x18283c, emissiveIntensity: .3 }),
  pine: () => std('pine', { color: 0x1f6b3d, roughness: .7 }),
  globeGlass: () => physical('globeGlass', { color: 0xcfeeff, roughness: .02, metalness: 0, clearcoat: 1, transparent: true, opacity: .26, depthWrite: false, envMapIntensity: 2.2, specularIntensity: 1, ior: 1.5 }),
  dark: () => std('dark', { color: 0x130b07, roughness: .9 }),
  bulb: () => std('bulb', { color: 0xffe2a8, emissive: 0xffc061, emissiveIntensity: 1.3 }),
  warmLight: () => std('warmLight', { color: 0xffd38a, emissive: 0xffb347, emissiveIntensity: 3.2 }),
};

// Ornament glass by value tier.
export const ORNAMENT_TIERS = [
  { max: 5, color: 0x18a35a, core: 0x6dffb0, name: 'emerald' },
  { max: 10, color: 0x1f5fe0, core: 0x8fd2ff, name: 'sapphire' },
  { max: 25, color: 0x8a2be2, core: 0xe0a8ff, name: 'amethyst' },
  { max: 50, color: 0xd11d3c, core: 0xffa3b4, name: 'ruby' },
  { max: Infinity, color: 0xf0b32e, core: 0xfff0b5, name: 'gold' },
];
export const tierFor = v => ORNAMENT_TIERS.find(t => v <= t.max);
export const ornamentGlass = v => {
  const t = tierFor(v);
  return physical('og' + t.name, { color: t.color, roughness: .06, metalness: .15, clearcoat: 1, clearcoatRoughness: .02, iridescence: .6, iridescenceIOR: 1.6, transparent: true, opacity: .82, envMapIntensity: 1.8, emissive: t.color, emissiveIntensity: .18 });
};
export const ornamentCore = v => {
  const t = tierFor(v);
  return std('oc' + t.name, { color: t.core, emissive: t.core, emissiveIntensity: 1.6, transparent: true, opacity: .55, depthWrite: false });
};

/* A crisp numeric label texture for ornament values (×N). */
export function valueLabel(text, { w = 256, h = 128, fill = ['#fff7d6', '#ffcf5a', '#c98617'] } = {}) {
  return once('lbl' + text + fill.join(), () => canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    g.font = `800 ${h * .72}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = h * .13; g.strokeStyle = '#2a1204'; g.strokeText(text, w / 2, h * .54);
    const gr = g.createLinearGradient(0, h * .2, 0, h * .85); fill.forEach((c, i) => gr.addColorStop(i / (fill.length - 1), c));
    g.fillStyle = gr; g.fillText(text, w / 2, h * .54);
  }, { repeat: [1, 1] }));
}

/** Applies the board clipping planes to every material under an object (cloned per object type once). */
const clipped = new Map();
export function clipMaterials(obj) {
  const one = m => {
    if (m.userData.clipped) return m;
    if (!clipped.has(m)) { const c = m.clone(); c.clippingPlanes = symbolClip; c.userData.clipped = true; if (m.onBeforeCompile) { c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; } clipped.set(m, c); }
    return clipped.get(m);
  };
  obj.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
}
export { canvasTex, noise };
