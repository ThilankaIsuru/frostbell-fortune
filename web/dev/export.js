// Exports every procedural model to binary glTF (.glb) for editing in Blender/Maya/etc.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { SYMBOL_BUILDERS, SYMBOL_NAMES, ornament, heroBell, boardFrame, text3D, garland } from '../src/scene/models.js';
import { createMascot } from '../src/scene/mascot.js';
const exporter = new GLTFExporter();
const toB64 = buf => { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
window.exportAll = async () => {
  const items = SYMBOL_NAMES.map((n, i) => [`symbol_${i}_${n}`, SYMBOL_BUILDERS[i]()]);
  for (const v of [2, 5, 10, 25, 50, 100]) items.push([`ornament_x${v}`, ornament(v)]);
  items.push(['mascot_bjorn', createMascot().root], ['hero_frostbell', heroBell()], ['board_frame', boardFrame(6, 5)], ['logo_frostbell', text3D('FROSTBELL')], ['logo_fortune', text3D('FORTUNE')]);
  items.push(['garland', garland([new THREE.Vector3(-3.4, 2.9, .35), new THREE.Vector3(0, 2.86, .5), new THREE.Vector3(3.4, 2.9, .35)])]);
  const out = {};
  for (const [name, obj] of items) {
    obj.name = name;
    const glb = await exporter.parseAsync(obj, { binary: true, onlyVisible: true });
    out[name] = toB64(glb);
  }
  return out;
};
window.__ready = true;
