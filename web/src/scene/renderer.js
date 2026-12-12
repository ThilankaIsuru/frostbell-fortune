// WebGL renderer, physically based environment lighting, bloom and quality tiers.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export function pickQuality() {
  const q = new URLSearchParams(location.search).get('quality');
  if (q === 'low' || q === 'high') return q;
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100);
  const cores = navigator.hardwareConcurrency || 4;
  return mobile || cores <= 4 ? 'low' : 'high';
}

/** A studio-style environment: deep night surround with warm and cool light panels for brass highlights. */
function buildEnvironment(renderer) {
  const env = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: {},
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 v; void main(){ float h = v.y*.5+.5; vec3 c = mix(vec3(.10,.10,.16), vec3(.35,.42,.62), smoothstep(.2,1.,h)); c += vec3(.9,.6,.25)*smoothstep(.55,.0,abs(v.y+.15))*.45; gl_FragColor = vec4(c,1.); }',
  }));
  env.add(sky);
  const panel = (w, h, color, intensity, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); env.add(m);
  };
  panel(8, 4, 0xfff0d8, 3.2, [0, 9, 6], [0, 0, 0]);       // key softbox
  panel(3, 10, 0xffb45a, 2.4, [-9, 2, 3], [0, 0, 0]);     // warm strip
  panel(3, 10, 0x7fb8ff, 2.0, [9, 1, 2], [0, 0, 0]);      // cool strip
  panel(10, 2, 0xffffff, 1.2, [0, -6, 8], [0, 0, 0]);     // floor bounce
  panel(14, 7, 0xffe7c4, 1.25, [0, 1.5, 15], [0, 0, 0]);  // front softbox: lights faces that point at the camera
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, .02); pm.dispose();
  return rt.texture;
}

export function createRenderer(canvas, quality) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'high', alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('capture') });
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const dprCap = quality === 'high' ? 2 : 1.5;
  const scene = new THREE.Scene();
  scene.environment = buildEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(28, 16 / 9, .1, 400);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), quality === 'high' ? .5 : .4, .45, .96);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const key = new THREE.DirectionalLight(0xfff4e2, 1.55); key.position.set(-4, 7, 10); scene.add(key);
  const fill = new THREE.DirectionalLight(0xbfd8ff, .35); fill.position.set(5, -1, 8); scene.add(fill);
  const rim = new THREE.DirectionalLight(0x8fbaff, 1.1); rim.position.set(6, 3, -4); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xcfe2ff, 0x3a2a40, .55));
  function resize(w, h) {
    const dpr = Math.min(devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr); composer.setSize(w, h);
    bloom.resolution.set(w * dpr / 2, h * dpr / 2);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  return { renderer, scene, camera, composer, bloom, resize, quality, render: () => composer.render() };
}
