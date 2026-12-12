// Particle effects (sparkle bursts, snow puffs, coin showers) and a collect-trail system.
import * as THREE from 'three';

const MAX = 2600;
export function createFX(scene, clock) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), size = new Float32Array(MAX), alpha = new Float32Array(MAX);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 1 } },
    vertexShader: `attribute vec3 color; attribute float size; attribute float alpha; uniform float uPx; varying vec3 vC; varying float vA;
      void main(){ vC=color; vA=alpha; vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; gl_PointSize = size*uPx*(100./-mv.z); }`,
    fragmentShader: `varying vec3 vC; varying float vA;
      void main(){ vec2 p = gl_PointCoord-.5; float d = length(p);
        float star = max(0., 1. - abs(p.x)*abs(p.y)*90.) * smoothstep(.5,.0,d);
        float core = smoothstep(.22,.0,d);
        float a = (core + star*.6) * vA; if (a < .01) discard; gl_FragColor = vec4(vC*(1.+core), a); }`,
  });
  const points = new THREE.Points(geo, material); points.frustumCulled = false; points.renderOrder = 20; scene.add(points);
  const parts = []; for (let i = 0; i < MAX; i++) parts.push({ life: 0 });
  let cursor = 0;
  const c = new THREE.Color();
  function spawn(p) { const o = parts[cursor]; cursor = (cursor + 1) % MAX; Object.assign(o, p); o.age = 0; return o; }

  clock.onFrame((dt, d) => {
    for (let i = 0; i < MAX; i++) {
      const o = parts[i];
      if (o.life <= 0) { alpha[i] = 0; continue; }
      o.age += d; const k = o.age / o.life;
      if (k >= 1) { o.life = 0; alpha[i] = 0; continue; }
      if (o.target) {               // homing trail particle
        const e = 1 - Math.pow(1 - Math.min(1, k * 1.15), 3);
        o.x = o.sx + (o.target.x - o.sx) * e; o.y = o.sy + (o.target.y - o.sy) * e + Math.sin(e * Math.PI) * o.arc; o.z = o.sz + (o.target.z - o.sz) * e;
      } else {
        o.vy -= o.g * d; o.vx *= 1 - o.drag * d; o.vy *= 1 - o.drag * d; o.vz *= 1 - o.drag * d;
        o.x += o.vx * d; o.y += o.vy * d; o.z += o.vz * d;
      }
      pos[i * 3] = o.x; pos[i * 3 + 1] = o.y; pos[i * 3 + 2] = o.z;
      col[i * 3] = o.r; col[i * 3 + 1] = o.gC; col[i * 3 + 2] = o.b;
      size[i] = o.s * (o.grow ? (1 + k) : (1 - k * .6)); alpha[i] = (k < .1 ? k * 10 : 1 - Math.pow((k - .1) / .9, 2)) * o.a;
    }
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.size.needsUpdate = geo.attributes.alpha.needsUpdate = true;
  });

  return {
    points, material,
    burst(at, color = 0xfff0c0, n = 26, power = 2.6) {
      c.set(color);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, e = (Math.random() - .3) * Math.PI * .5, v = power * (.4 + Math.random() * .8);
        spawn({ x: at.x, y: at.y, z: at.z + .3, vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(a) * Math.cos(e) * v + .8, vz: Math.sin(e) * v * .4,
          g: 3.2, drag: 1.6, life: .55 + Math.random() * .45, s: .9 + Math.random() * 1.2, a: 1, r: c.r, gC: c.g, b: c.b, target: null, grow: false });
      }
      for (let i = 0; i < n / 2; i++) {      // snow puff
        const a = Math.random() * Math.PI * 2, v = .7 + Math.random() * .8;
        spawn({ x: at.x, y: at.y, z: at.z + .2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0, g: .4, drag: 2.5, life: .7 + Math.random() * .4, s: 1.6 + Math.random(), a: .35, r: .85, gC: .92, b: 1, target: null, grow: true });
      }
    },
    trail(from, to, color = 0xffd27a, n = 24, dur = .6) {
      c.set(color);
      for (let i = 0; i < n; i++) {
        spawn({ sx: from.x + (Math.random() - .5) * .2, sy: from.y + (Math.random() - .5) * .2, sz: from.z + .4, x: from.x, y: from.y, z: from.z, target: to, arc: .6 + Math.random() * .6,
          life: dur * (.8 + i / n * .5), s: 1.2 - i / n * .6, a: 1, r: c.r, gC: c.g, b: c.b, grow: false });
      }
    },
    shower(center, width, color, n = 60) {
      c.set(color);
      for (let i = 0; i < n; i++) spawn({ x: center.x + (Math.random() - .5) * width, y: center.y + 3 + Math.random() * 2, z: center.z + Math.random() * 1.5, vx: (Math.random() - .5) * .6, vy: -1 - Math.random() * 2, vz: 0, g: 2, drag: .4, life: 1.6 + Math.random(), s: 1.2 + Math.random() * 1.4, a: .9, r: c.r, gC: c.g, b: c.b, target: null, grow: false });
    },
    setPixelRatio(px) { material.uniforms.uPx.value = px; },
  };
}
