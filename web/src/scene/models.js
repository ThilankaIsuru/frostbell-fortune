// Procedural 3D models: the complete Frostbell symbol set, hero objects, board frame and 3D type.
// Every mesh is built from explicit geometry in this file (lathe profiles, extruded silhouettes,
// swept tubes, primitives). tools/export_models.mjs writes each one to an editable .glb.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat, ornamentGlass, ornamentCore, valueLabel, tierFor, tex } from './materials.js';
import { toon, ink, glint, inkMaterial } from './ink.js';
import glyphData from '../gen/glyphs.json';

const V2 = (x, y) => new THREE.Vector2(x, y);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); if (name) o.name = name; return o; };

function extrude(shape, depth, bevel = .03, segs = 3, curveSegments = 24) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .85, bevelSegments: segs, curveSegments });
  g.translate(0, 0, -depth / 2); g.computeVertexNormals(); return g;
}
/** Scale + centre a group so its largest extent equals `size`. */
function fit(group, size = .86) {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group), s = box.getSize(V3()), c = box.getCenter(V3());
  const k = size / Math.max(s.x, s.y);
  const wrap = new THREE.Group(); group.position.sub(c); wrap.add(group); wrap.scale.setScalar(k);
  return wrap;
}

/* ---------------- shared parts ---------------- */
const INK = { thick: .00295, color: 0x1c0d06 };
function snowCap(width, y, z = 0, n = 5, size = .1) {
  const g = new THREE.Group(); const geo = new THREE.SphereGeometry(1, 20, 14); const m = toon(0xffffff, { rim: .25, steps: [150, 205, 240, 255] });
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? .5 : i / (n - 1); const r = size * (.75 + .5 * Math.sin(i * 2.3 + 1) ** 2);
    const b = mesh(geo, m); b.scale.set(r * 1.25, r * .7, r * .9); b.position.set(-width / 2 + t * width, y + r * .25, z); g.add(b);
  }
  return g;
}
function hollySprig(scale = 1) {
  const g = new THREE.Group();
  const leaf = new THREE.Shape(); leaf.moveTo(0, 0);
  leaf.bezierCurveTo(.08, .06, .07, .14, .12, .2); leaf.bezierCurveTo(.06, .22, .07, .3, .02, .38); leaf.bezierCurveTo(0, .4, 0, .4, -.02, .38);
  leaf.bezierCurveTo(-.07, .3, -.06, .22, -.12, .2); leaf.bezierCurveTo(-.07, .14, -.08, .06, 0, 0);
  const lg = extrude(leaf, .02, .015, 2, 10);
  [[-.7, 0], [.7, 0]].forEach(([r]) => { const l = mesh(lg, toon(0x1f9b46)); l.rotation.z = r; g.add(l); });
  const bg = new THREE.SphereGeometry(.055, 16, 12);
  [[-.04, .0, .05], [.045, .01, .045], [0, .06, .06]].forEach(([x, y, z]) => { const b = mesh(bg, toon(0xe8162f, { rim: .5 })); b.position.set(x, y, z); g.add(b); const gl = glint(.03, .02, .5, .9); gl.position.set(x - .015, y + .02, z + .056); g.add(gl); });
  g.scale.setScalar(scale); return g;
}
function bowMesh(size, color) {
  const g = new THREE.Group(); const m = toon(color, { rim: .45 });
  const loop = new THREE.TorusGeometry(size * .42, size * .14, 14, 32);
  [-1, 1].forEach(sx => { const l = mesh(loop, m); l.scale.set(1, .62, .6); l.position.x = sx * size * .4; l.rotation.z = sx * .35; g.add(l); });
  const knot = mesh(new THREE.SphereGeometry(size * .19, 20, 14), m); knot.scale.set(1, 1.1, .8); g.add(knot);
  const tail = new THREE.Shape(); tail.moveTo(0, 0); tail.lineTo(size * .16, -size * .6); tail.lineTo(size * .05, -size * .5); tail.lineTo(-size * .03, -size * .62); tail.lineTo(-size * .07, 0);
  const tg = extrude(tail, size * .05, size * .02, 1);
  [-1, 1].forEach(sx => { const t = mesh(tg, m); t.scale.x = sx; t.position.set(sx * size * .03, -size * .05, -size * .02); t.rotation.z = sx * .28; g.add(t); });
  return g;
}

/* ---------------- low symbols: Christmas royals ---------------- */
const ROYALS = [
  ['10', 0xff8a1f, 0xb44a06, 'snowflake'], ['J', 0x38d47a, 0x13804a, 'bow'], ['Q', 0xff4f93, 0xb0184f, 'holly'], ['K', 0x3aa6ff, 0x1557b3, 'bauble'], ['A', 0xffcd2e, 0xc27a06, 'star'],
];
function royal(i) {
  const [txt, col, edgeCol, accent] = ROYALS[i];
  const g = new THREE.Group();
  const face = toon(col, { rim: .5, steps: [110, 185, 235, 255] }), side = toon(edgeCol, { rim: .2 });
  const t = text3D(txt, { material: face, edge: side, depth: .34, tracking: txt === '10' ? -.02 : .04 });
  g.add(t);
  const w = t.userData.width, h = t.userData.height;
  const gl = glint(w * .28, h * .09, .25, .55); gl.position.set(-w * .18, h * .26, .19); g.add(gl);
  const cap = snowCap(w * .9, h / 2 - .02, .03, txt === '10' ? 6 : 4, .085); g.add(cap);
  let acc;
  if (accent === 'holly') acc = hollySprig(.75);
  else if (accent === 'bow') acc = bowMesh(.22, 0xe8162f);
  else if (accent === 'bauble') { acc = new THREE.Group(); const b = mesh(new THREE.SphereGeometry(.09, 24, 16), toon(0xe8162f, { rim: .6 })); acc.add(b); const c = mesh(new THREE.CylinderGeometry(.03, .035, .04, 12), mat.gold()); c.position.y = .1; acc.add(c); const gg = glint(.05, .03, .6, .9); gg.position.set(-.03, .03, .09); acc.add(gg); }
  else if (accent === 'star') { acc = mesh(extrude(starShape(.11, .05), .03, .02, 1), mat.gold()); }
  else { acc = new THREE.Group(); for (let a = 0; a < 3; a++) { const bar = mesh(new THREE.CapsuleGeometry(.012, .15, 4, 8), toon(0xffffff)); bar.rotation.z = a * Math.PI / 3; acc.add(bar); } }
  acc.name="festive";acc.position.set(w * .38, h * .5 + .04, .16); g.add(acc);
  g.rotation.z = (i % 2 ? -.04 : .05);
  return ink(fit(g, .8), INK);
}

/* ---------------- high symbols ---------------- */
function gift() {
  const g = new THREE.Group();
  const wrap = toon(0xd0142e, { rim: .45, map: tex.giftDots() });
  const box = mesh(new RoundedBoxGeometry(.56, .44, .44, 4, .04), wrap, 'box'); box.position.y = -.08; g.add(box);
  const lid = mesh(new RoundedBoxGeometry(.62, .13, .5, 4, .04), wrap, 'lid'); lid.position.y = .18; g.add(lid);
  const rib = mat.gold();
  [[.1, .446, .462, 0, -.08], [.575, .46, .1, 0, -.08]].forEach(([x, y, z, px, py]) => { const r = mesh(new THREE.BoxGeometry(x, y, z), rib); r.position.set(px, py, 0); g.add(r); });
  const r3 = mesh(new THREE.BoxGeometry(.635, .135, .1), rib); r3.position.y = .18; g.add(r3);
  const r4 = mesh(new THREE.BoxGeometry(.1, .135, .515), rib); r4.position.y = .18; g.add(r4);
  const bow = bowMesh(.36, 0xffc531); bow.position.set(0, .32, .02); g.add(bow);
  const hinge=new THREE.Group(); hinge.name='giftTop'; hinge.position.y=.18; g.add(hinge);
  for(const piece of [lid,r3,r4,bow]){piece.position.y-=.18;hinge.add(piece);}
  const gl = glint(.16, .05, .3, .6); gl.position.set(-.16, .02, .225); g.add(gl);
  g.rotation.set(.3, -.48, 0);
  return ink(fit(g, .92), INK);
}
function snowGlobe() {
  const g = new THREE.Group();
  const base = new THREE.LatheGeometry([V2(0, -.42), V2(.31, -.42), V2(.33, -.39), V2(.32, -.33), V2(.27, -.25), V2(.23, -.2), V2(0, -.2)], 48);
  g.add(mesh(base, toon(0x8a3b16, { rim: .3 }), 'base'));
  const band = mesh(new THREE.TorusGeometry(.318, .02, 10, 48), mat.gold()); band.rotation.x = Math.PI / 2; band.position.y = -.36; g.add(band);
  const rim = mesh(new THREE.TorusGeometry(.235, .02, 10, 48), mat.gold()); rim.rotation.x = Math.PI / 2; rim.position.y = -.21; g.add(rim);
  const ground = mesh(new THREE.CylinderGeometry(.24, .24, .05, 40), toon(0xffffff), 'snow'); ground.position.y = -.19; g.add(ground);
  const tree = new THREE.Group();
  [[.13, .14, -.08], [.1, .12, 0], [.07, .1, .07]].forEach(([r, h, y]) => { const c = mesh(new THREE.ConeGeometry(r, h, 16), toon(0x1fa04e)); c.position.y = y; tree.add(c); });
  const topStar = mesh(extrude(starShape(.04, .017), .012, .006, 1), mat.gold()); topStar.position.y = .15; tree.add(topStar);
  [[.05, -.05, .08, 0xff3355], [-.06, -.0, .06, 0xffd23f], [.03, .05, .05, 0x46b7ff]].forEach(([x, y, z, c]) => { const b = mesh(new THREE.SphereGeometry(.018, 10, 8), toon(c, { emissive: c, emissiveIntensity: .8 })); b.position.set(x, y, z); tree.add(b); });
  tree.position.set(-.06, -.05, 0); g.add(tree);
  const house = new THREE.Group(); house.add(mesh(new THREE.BoxGeometry(.1, .08, .08), toon(0xd9473b)));
  const roof = mesh(new THREE.ConeGeometry(.085, .06, 4), toon(0xffffff)); roof.position.y = .07; roof.rotation.y = Math.PI / 4; house.add(roof);
  house.position.set(.11, -.13, .04); g.add(house);
  const flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(.012, 6, 4), toon(0xffffff), 40); const m4 = new THREE.Matrix4(); let s = 7;
  for (let i = 0; i < 40; i++) { s = (s * 9301 + 49297) % 233280; const a = s / 233280 * 6.28; s = (s * 9301 + 49297) % 233280; const r = Math.sqrt(s / 233280) * .24; s = (s * 9301 + 49297) % 233280; m4.setPosition(Math.cos(a) * r, -.15 + s / 233280 * .42, Math.sin(a) * r); flakes.setMatrixAt(i, m4); }
  flakes.name = 'flakes'; g.add(flakes);
  const glass = mesh(new THREE.SphereGeometry(.315, 48, 32), mat.globeGlass(), 'glass'); glass.position.y = .04; glass.renderOrder = 2; g.add(glass);
  const gl = glint(.12, .2, .6, .7); gl.position.set(-.14, .16, .3); g.add(gl);
  const gl2 = glint(.04, .04, 0, .8); gl2.position.set(.12, .24, .28); g.add(gl2);
  ink(g, INK);
  return fit(g, .92);
}
export function bellGeometry(seg = 64) {
  const prof = [V2(0, .44), V2(.05, .44), V2(.07, .42), V2(.085, .38), V2(.11, .3), V2(.135, .2), V2(.16, .08), V2(.19, -.04), V2(.23, -.15), V2(.29, -.24), V2(.345, -.29), V2(.37, -.31), V2(.37, -.335), V2(.34, -.345), V2(.3, -.33), V2(.22, -.27), V2(.15, -.17), V2(.1, -.05), V2(0, -.02)];
  return new THREE.LatheGeometry(prof.reverse(), seg);
}
function bell({ hero = false } = {}) {
  const g = new THREE.Group();
  const body = mesh(bellGeometry(hero ? 128 : 64), mat.gold(), 'brass'); body.userData.noInk = true; g.add(body);
  const shell = mesh(new THREE.LatheGeometry([V2(0, .44), V2(.05, .44), V2(.07, .42), V2(.085, .38), V2(.11, .3), V2(.135, .2), V2(.16, .08), V2(.19, -.04), V2(.23, -.15), V2(.29, -.24), V2(.345, -.29), V2(.37, -.31), V2(.37, -.335), V2(0, -.335)].reverse(), 48), inkMaterial(.00295, 0x1c0d06));
  shell.userData.isInk = true; body.add(shell);
  const band = mesh(new THREE.TorusGeometry(.228, .02, 12, 48), toon(0xe8162f, { rim: .4 }), 'band'); band.rotation.x = Math.PI / 2; band.position.y = -.15; g.add(band);
  const lip = mesh(new THREE.TorusGeometry(.36, .026, 12, 48), mat.brass()); lip.rotation.x = Math.PI / 2; lip.position.y = -.322; g.add(lip);
  const clapper = mesh(new THREE.SphereGeometry(.09, 24, 18), mat.antiqueBrass(), 'clapper'); clapper.position.y = -.37; g.add(clapper);
  const crown = mesh(new THREE.TorusGeometry(.07, .024, 12, 32), mat.brass(), 'crown'); crown.position.y = .5; g.add(crown);
  const bow = bowMesh(.36, 0xe8162f); bow.position.set(0, .44, .1); g.add(bow);
  const sprig = hollySprig(.9); sprig.position.set(-.17, .36, .14); sprig.rotation.z = .5; g.add(sprig);
  const gl = glint(.07, .22, .25, .65); gl.position.set(-.13, -.02, .26); gl.rotation.y = -.4; g.add(gl);
  ink(g, INK);
  return hero ? g : fit(g, .92);
}
export function starShape(R, r, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r : R; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  s.closePath(); return s;
}
function goldenStar() {
  const g = new THREE.Group();
  const star = new THREE.ExtrudeGeometry(starShape(.47, .21), { depth: .08, bevelEnabled: true, bevelThickness: .1, bevelSize: .075, bevelSegments: 1, curveSegments: 1 });
  star.translate(0, 0, -.04); star.computeVertexNormals(); g.add(mesh(star, mat.gold(), 'gold'));
  const gem = mesh(new THREE.OctahedronGeometry(.13, 0), mat.ice(), 'gem'); gem.scale.set(1, 1.15, .55); gem.position.z = .16; g.add(gem);
  const gl = glint(.06, .03, .4, .9); gl.position.set(-.04, .06, .24); g.add(gl);
  [[-.3, .32], [.36, .18], [.1, -.4]].forEach(([x, y]) => { const sp = mesh(extrude(starShape(.05, .012, 4), .005, .002, 1), new THREE.MeshBasicMaterial({ color: 0xfff6d0, toneMapped: false })); sp.position.set(x, y, .2); sp.userData.noInk = true; sp.name = 'sparkle'; g.add(sp); });
  ink(g, INK);
  return fit(g, .94);
}

/* ---------------- special symbols ---------------- */
function sleigh() {
  const root = new THREE.Group();
  const disc = mesh(new THREE.CylinderGeometry(.47, .47, .06, 64), toon(0x163a8a, { rim: .5 }), 'medallion'); disc.rotation.x = Math.PI / 2; disc.position.z = -.16; root.add(disc);
  const rim = mesh(new THREE.TorusGeometry(.47, .04, 14, 72), mat.gold(), 'rim'); rim.position.z = -.12; root.add(rim);
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(.018, 10, 8), mat.bulb(), 20); const m4 = new THREE.Matrix4();
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; m4.setPosition(Math.cos(a) * .41, Math.sin(a) * .41, -.11); dots.setMatrixAt(i, m4); }
  dots.name = 'lights'; root.add(dots);
  const moon = mesh(new THREE.CircleGeometry(.12, 32), new THREE.MeshBasicMaterial({ color: 0xfff1b8, toneMapped: false })); moon.position.set(.22, .2, -.12); moon.userData.noInk = true; root.add(moon);
  const g = new THREE.Group();
  const side = new THREE.Shape();
  side.moveTo(-.34, -.06); side.lineTo(.22, -.06); side.bezierCurveTo(.34, -.06, .4, .05, .38, .18);
  side.bezierCurveTo(.36, .3, .26, .32, .24, .24); side.bezierCurveTo(.23, .17, .3, .16, .3, .1);
  side.lineTo(.12, .08); side.lineTo(-.22, .1); side.bezierCurveTo(-.3, .1, -.34, .18, -.36, .22); side.lineTo(-.38, .02); side.closePath();
  g.add(mesh(extrude(side, .3, .035, 3), toon(0xe3263c, { rim: .55 }), 'body'));
  const trimPts = side.getSpacedPoints(80).filter(p => p.y > .05).map(p => V3(p.x, p.y, .17));
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts), 80, .016, 8), mat.gold(), 'trim'));
  const runner = [V3(-.38, -.2, 0), V3(.2, -.2, 0), V3(.33, -.19, 0), V3(.42, -.12, 0), V3(.44, -.02, 0), V3(.38, .02, 0), V3(.34, -.04, 0)];
  const rg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(runner), 64, .026, 10);
  [-.11, .11].forEach(z => { const r = mesh(rg, mat.gold(), 'runner'); r.position.z = z; g.add(r); [-.22, .08].forEach(x => { const post = mesh(new THREE.CylinderGeometry(.017, .017, .15, 8), mat.gold()); post.position.set(x, -.13, z); g.add(post); }); });
  const sack = mesh(new THREE.SphereGeometry(.15, 20, 16), toon(0x8a5a2c, { rim: .3 })); sack.scale.set(1.1, .9, .9); sack.position.set(-.13, .2, 0); g.add(sack);
  const p1 = mesh(new RoundedBoxGeometry(.13, .12, .12, 3, .02), toon(0x38d47a)); p1.position.set(.02, .17, .04); p1.rotation.z = -.2; g.add(p1);
  const p2 = mesh(new RoundedBoxGeometry(.1, .1, .1, 3, .02), toon(0xffcd2e)); p2.position.set(-.05, .3, .05); p2.rotation.z = .3; g.add(p2);
  const gl = glint(.18, .04, .1, .55); gl.position.set(-.05, .02, .19); g.add(gl);
  g.rotation.set(.16, -.45, 0); g.position.set(0, .06, .05); g.scale.setScalar(1.12);
  root.add(g);
  // "SCATTER" ribbon
  const rib = new THREE.Shape(); rib.moveTo(-.48, -.07); rib.lineTo(.48, -.07); rib.lineTo(.42, 0); rib.lineTo(.48, .07); rib.lineTo(-.48, .07); rib.lineTo(-.42, 0); rib.closePath();
  const ribbon = mesh(extrude(rib, .04, .015, 1), toon(0xc9142c, { rim: .3 })); ribbon.scale.set(1.12, 2.1, 1); ribbon.position.set(0, -.38, .22); root.add(ribbon);
  const word = text3D('SCATTER', { material: toon(0xfff1a8, { rim: 0, emissive: 0x5a3a00, emissiveIntensity: .4 }), edge: toon(0xb06d06), depth: .05, tracking: .03 }); word.scale.setScalar(.27); word.position.set(0, -.385, .3); ink(word, { thick: .0011, color: 0x3a0610 }); root.add(word);
  ink(root, INK);
  return fit(root, .97);
}

/** Ornament multiplier: glass bauble + brass cap + glowing core + bold value label. */
export function ornament(value, { labelled = true } = {}) {
  const g = new THREE.Group();
  const core = mesh(new THREE.SphereGeometry(.17, 24, 18), ornamentCore(value), 'core'); core.position.y = -.03; core.userData.noInk = true; g.add(core);
  const glass = mesh(new THREE.SphereGeometry(.31, 48, 32), ornamentGlass(value), 'glass'); glass.position.y = -.03; glass.renderOrder = 2; g.add(glass);
  const cap = mesh(new THREE.CylinderGeometry(.075, .09, .08, 24), mat.gold(), 'cap'); cap.position.y = .3; g.add(cap);
  const loop = mesh(new THREE.TorusGeometry(.04, .012, 8, 20), mat.gold()); loop.position.y = .37; g.add(loop);
  const gl = glint(.08, .16, .7, .75); gl.position.set(-.15, .08, .29); g.add(gl);
  const gl2 = glint(.03, .03, 0, .9); gl2.position.set(.13, -.17, .28); g.add(gl2);
  ink(g, INK);
  if (labelled) {
    const lbl = mesh(new THREE.PlaneGeometry(.72, .36), new THREE.MeshBasicMaterial({ map: valueLabel('×' + value), transparent: true, depthWrite: false, toneMapped: false }), 'label');
    lbl.position.set(0, -.06, .34); lbl.renderOrder = 6; lbl.userData.noInk = true; g.add(lbl);
  }
  g.userData.tier = tierFor(value).name;
  return fit(g, .92);
}

/* ---------------- hero / frame / decor ---------------- */
export function heroBell() { const g = bell({ hero: true }); const holder = new THREE.Group(); holder.add(g); g.position.y = -.5; return holder; }

export function boardFrame(w, h) {
  const g = new THREE.Group();
  const rr = (W, H, r) => { const s = new THREE.Shape(); s.moveTo(-W / 2 + r, -H / 2); s.lineTo(W / 2 - r, -H / 2); s.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + r); s.lineTo(W / 2, H / 2 - r); s.quadraticCurveTo(W / 2, H / 2, W / 2 - r, H / 2); s.lineTo(-W / 2 + r, H / 2); s.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - r); s.lineTo(-W / 2, -H / 2 + r); s.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + r, -H / 2); return s; };
  const outer = rr(w + .66, h + .66, .3); outer.holes.push(rr(w + .1, h + .1, .1));
  const fg = new THREE.ExtrudeGeometry(outer, { depth: .18, bevelEnabled: true, bevelThickness: .07, bevelSize: .06, bevelSegments: 3, curveSegments: 16 }); fg.translate(0, 0, -.09);
  const wood = mesh(fg, toon(0x7b3a17, { map: tex.woodToon(), rim: .25 }), 'frame'); g.add(wood);
  const inner = rr(w + .22, h + .22, .14); inner.holes.push(rr(w + .06, h + .06, .09));
  const ig = new THREE.ExtrudeGeometry(inner, { depth: .05, bevelEnabled: true, bevelThickness: .03, bevelSize: .02, bevelSegments: 2 }); ig.translate(0, 0, .04);
  g.add(mesh(ig, mat.gold(), 'inlay'));
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = mesh(new THREE.SphereGeometry(.13, 24, 16), mat.gold()); c.position.set(x * (w / 2 + .2), y * (h / 2 + .2), .17); c.scale.z = .5; g.add(c); const gem = mesh(new THREE.OctahedronGeometry(.065), toon(0xe8162f, { rim: .6 })); gem.position.set(x * (w / 2 + .2), y * (h / 2 + .2), .25); g.add(gem); }
  // snow piled along the top edge, drips on the sides
  const caps = snowCap(w + .7, h / 2 + .38, .05, 16, .16); g.add(caps);
  [[-w / 2 - .33, h / 2 + .1], [w / 2 + .33, h / 2 + .05]].forEach(([x, y]) => { const c = snowCap(.25, y, .05, 3, .12); c.position.x = x; c.rotation.z = Math.PI / 2; g.add(c); });
  ink(g, { thick: .003, color: 0x1c0d06 });
  return g;
}
export function garland(points, { bulbs = 18, thickness = .18 } = {}) {
  const g = new THREE.Group(); const curve = new THREE.CatmullRomCurve3(points);
  const tube = mesh(new THREE.TubeGeometry(curve, 80, thickness * .45, 10), toon(0x157a3c, { rim: .3 })); g.add(tube);
  const needles = new THREE.InstancedMesh(new THREE.ConeGeometry(.05, .2, 5), toon(0x1f9b46), 700); const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const e = new THREE.Euler();
  let s = 99; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 700; i++) { const p = curve.getPointAt(i / 700); e.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28); q.setFromEuler(e); const off = V3((rnd() - .5) * thickness, (rnd() - .5) * thickness, (rnd() - .5) * thickness); m4.compose(p.clone().add(off), q, V3(1, 1, 1).multiplyScalar(.7 + rnd() * .6)); needles.setMatrixAt(i, m4); }
  g.add(needles); ink(tube, { thick: .004 });
  const bulbGeo = new THREE.SphereGeometry(.06, 14, 10); const colors = [0xffc93a, 0xff4f5e, 0x58c8ff, 0x7dff8f];
  g.userData.bulbs = [];
  for (let i = 0; i < bulbs; i++) { const p = curve.getPointAt((i + .5) / bulbs); const m = new THREE.MeshStandardMaterial({ color: colors[i % 4], emissive: colors[i % 4], emissiveIntensity: 2.2 }); const b = mesh(bulbGeo, m); b.scale.y = 1.3; b.position.copy(p).add(V3(0, -.09, .1)); g.add(b); g.userData.bulbs.push(b); }
  return g;
}
/* ---------------- 3D type ---------------- */
const glyphGeo = new Map();
function glyphShapes(ch) {
  const gd = glyphData.glyphs[ch]; if (!gd) return null;
  const sp = new THREE.ShapePath(); const k = 1 / glyphData.unitsPerEm;
  for (const c of gd.cmds) {
    if (c[0] === 'M') sp.moveTo(c[1] * k, c[2] * k);
    else if (c[0] === 'L') sp.lineTo(c[1] * k, c[2] * k);
    else if (c[0] === 'Q') sp.quadraticCurveTo(c[1] * k, c[2] * k, c[3] * k, c[4] * k);
    else if (c[0] === 'C') sp.bezierCurveTo(c[1] * k, c[2] * k, c[3] * k, c[4] * k, c[5] * k, c[6] * k);
  }
  return sp.toShapes(true);
}
export function glyphGeometry(ch, depth = .18) {
  const key = ch + depth;
  if (!glyphGeo.has(key)) {
    const shapes = glyphShapes(ch);
    glyphGeo.set(key, shapes && shapes.length ? new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: .035, bevelSize: .022, bevelSegments: 3, curveSegments: 6 }) : null);
  }
  return glyphGeo.get(key);
}
/** Builds extruded 3D text, centred, 1 unit cap height. */
export function text3D(str, { material = mat.gold(), depth = .18, tracking = .04, edge = mat.darkBrass() } = {}) {
  const g = new THREE.Group(); let x = 0; const k = 1 / glyphData.unitsPerEm;
  for (const ch of str) {
    if (ch === ' ') { x += .32; continue; }
    const gd = glyphData.glyphs[ch]; const geo = glyphGeometry(ch, depth);
    if (geo) { const m = mesh(geo, [material, edge]); m.position.x = x; g.add(m); }
    x += (gd ? gd.adv * k : .5) + tracking;
  }
  const box = new THREE.Box3().setFromObject(g); const c = box.getCenter(V3());
  g.children.forEach(m => { m.position.x -= c.x; m.position.y -= c.y; m.position.z -= depth / 2; });
  g.userData.width = box.max.x - box.min.x; g.userData.height = box.max.y - box.min.y;
  return g;
}

/* ---------------- registry ---------------- */
export const SYMBOL_BUILDERS = [() => royal(0), () => royal(1), () => royal(2), () => royal(3), () => royal(4), gift, snowGlobe, () => bell(), goldenStar, sleigh];
export const SYMBOL_NAMES = ['ten', 'jack', 'queen', 'king', 'ace', 'gift', 'snow_globe', 'frostbell', 'golden_star', 'sleigh'];
export const SYMBOL_LABELS = ['10', 'J', 'Q', 'K', 'A', 'Gift', 'Snow Globe', 'Frostbell', 'Golden Star', 'Sleigh'];
const prototypes = new Map();
/** Returns a fresh instance (shared geometry/materials) for a book symbol code. */
export function symbolInstance(code) {
  const key = code >= 1000 ? 'o' + (code - 1000) : 's' + code;
  if (!prototypes.has(key)) prototypes.set(key, code >= 1000 ? ornament(code - 1000) : SYMBOL_BUILDERS[code]());
  const o = prototypes.get(key).clone(true);
  o.userData.code = code;
  return o;
}
export function warmPrototypes(values) { for (let i = 0; i < 10; i++) symbolInstance(i); for (const v of values) symbolInstance(1000 + v); }
