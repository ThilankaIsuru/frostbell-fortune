// Stylised-3D toolkit: toon shading ramps and screen-constant ink outlines (inverted hull).
// This gives the real-time 3D models the bold illustrated read of the reference slots.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ramps = {};
export function ramp(steps = [70, 150, 215, 255]) {
  const k = steps.join();
  if (!ramps[k]) {
    const d = new Uint8Array(steps.length * 4); steps.forEach((v, i) => d.set([v, v, v, 255], i * 4));
    const t = new THREE.DataTexture(d, steps.length, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; ramps[k] = t;
  }
  return ramps[k];
}
const toonCache = new Map();
/** Cel-shaded material. `rim` adds a soft back-light rim like painted slot symbols. */
export function toon(color, { emissive = 0x000000, emissiveIntensity = 0, map = null, rim = .35, steps } = {}) {
  const key = [color, emissive, emissiveIntensity, map && map.uuid, rim, steps].join('|');
  if (toonCache.has(key)) return toonCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, emissive, emissiveIntensity, map, gradientMap: ramp(steps) });
  if (rim) {
    m.onBeforeCompile = sh => {
      sh.uniforms.uRim = { value: rim };
      sh.fragmentShader = 'uniform float uRim;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
        'float rimF = pow(1.0 - clamp(dot(normalize(vViewPosition) * -1.0, normal), 0.0, 1.0), 2.4);\n outgoingLight += mix(diffuseColor.rgb, vec3(1.), .35) * smoothstep(.5, .85, rimF) * uRim;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'toonrim' + rim;
  }
  toonCache.set(key, m); return m;
}

const inkCache = new Map();
export function inkMaterial(thick = .0032, color = 0x1a0b05) {
  const k = thick + ':' + color;
  if (!inkCache.has(k)) {
    inkCache.set(k, new THREE.ShaderMaterial({
      side: THREE.BackSide, clipping: true, uniforms: { uThick: { value: thick }, uColor: { value: new THREE.Color(color) } },
      vertexShader: `uniform float uThick;
        #include <clipping_planes_pars_vertex>
        void main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal);
          mvPosition.xyz += n * uThick * max(1.0, -mvPosition.z);
          #include <clipping_planes_vertex>
          gl_Position = projectionMatrix * mvPosition; }`,
      fragmentShader: `uniform vec3 uColor;
        #include <clipping_planes_pars_fragment>
        void main(){
          #include <clipping_planes_fragment>
          gl_FragColor = vec4(uColor, 1.0); }`,
    }));
  }
  return inkCache.get(k);
}
const smoothGeo = new WeakMap();
function smoothed(geo) {
  if (smoothGeo.has(geo)) return smoothGeo.get(geo);
  let g = geo.clone(); for (const a of Object.keys(g.attributes)) if (a !== 'position') g.deleteAttribute(a);
  g = mergeVertices(g, 1e-4); g.clearGroups(); g.computeVertexNormals(); smoothGeo.set(geo, g); return g;
}
/** Adds an ink outline to every mesh under `root` (skips instanced meshes, decals and flagged meshes). */
export function ink(root, { thick = .0032, color = 0x1a0b05 } = {}) {
  const meshes = []; root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.noInk && !o.userData.isInk && !o.children.some(c => c.userData.isInk)) meshes.push(o); });
  for (const m of meshes) {
    const o = new THREE.Mesh(smoothed(m.geometry), inkMaterial(thick, color)); o.userData.isInk = true; o.renderOrder = m.renderOrder - 1;
    m.add(o);
  }
  return root;
}
/** Painted highlight decal (flat white streak) used on glossy cartoon surfaces. */
export function glint(w, h, rot = .6, opacity = .85) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  m.scale.set(w, h, 1); m.rotation.z = rot; m.userData.noInk = true; m.renderOrder = 4; return m;
}
