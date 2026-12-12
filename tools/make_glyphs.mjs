// Extracts vector outlines from the OFL-licensed Cinzel font so titles can be extruded into
// real 3D geometry at runtime (no font files are needed by the 3D text system).
// Output: web/src/gen/glyphs.json  { unitsPerEm, ascender, glyphs: { char: { adv, cmds } } }
import * as opentype from '../web/node_modules/opentype.js/dist/opentype.mjs';
import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const font = opentype.parse(fs.readFileSync(root + 'web/node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff').buffer.slice(0));
const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789×x+-!.,';
const out = { unitsPerEm: font.unitsPerEm, ascender: font.ascender, glyphs: {} };
for (const ch of chars) {
  const g = font.charToGlyph(ch);
  const path = g.getPath(0, 0, font.unitsPerEm);
  // y is flipped to "up" here so runtime code can use it directly.
  const cmds = path.commands.map(c => {
    const r = v => Math.round(v * 10) / 10;
    switch (c.type) {
      case 'M': case 'L': return [c.type, r(c.x), r(-c.y)];
      case 'Q': return ['Q', r(c.x1), r(-c.y1), r(c.x), r(-c.y)];
      case 'C': return ['C', r(c.x1), r(-c.y1), r(c.x2), r(-c.y2), r(c.x), r(-c.y)];
      case 'Z': return ['Z'];
    }
  });
  out.glyphs[ch] = { adv: g.advanceWidth, cmds };
}
fs.mkdirSync(root + 'web/src/gen', { recursive: true });
fs.writeFileSync(root + 'web/src/gen/glyphs.json', JSON.stringify(out));
console.log('glyphs', Object.keys(out.glyphs).length, 'bytes', fs.statSync(root + 'web/src/gen/glyphs.json').size);
