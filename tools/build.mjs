// Builds both editions:
//   dist/studio/frontend/  — upload as the Stake Engine front version (index.html at root, relative assets)
//   dist/studio/math/      — upload as the matching math version (index.json + books + lookup tables)
//   dist/practice/Frostbell-Fortune.html — standalone virtual-credit edition (single file)
import * as esbuild from '../web/node_modules/esbuild/lib/main.js';
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const web = path.join(root, 'web'), dist = path.join(root, 'dist');
const config = JSON.parse(fs.readFileSync(path.join(root, 'math/config.json')));
const report = JSON.parse(fs.readFileSync(path.join(root, 'math/report.json')));
const reportSummary = Object.fromEntries(Object.entries(report).map(([k, v]) => [k, { sd:v.volatility_standardDeviationPerModeCost, exactRTPPercent: v.exactRTPPercent, maxWinBaseBets: v.maxWinBaseBets }]));
const publicCfg = { pay: config.pay, ornaments: config.ornaments, cap: config.cap, modes: config.modes };   // what the presentation needs
const template = fs.readFileSync(path.join(web, 'index.template.html'), 'utf8');
const sounds = fs.readdirSync(path.join(web, 'public/audio')).filter(f => f.endsWith('.mp3'));
const rm = p => fs.rmSync(p, { recursive: true, force: true });

async function bundle({ entry, practice }) {
  const r = await esbuild.build({
    entryPoints: [entry], bundle: true, minify: true, write: false, format: 'iife', target: ['es2020', 'safari15'], legalComments: 'eof',
    loader: { '.json': 'json', '.woff2': practice ? 'dataurl' : 'file' }, assetNames: 'assets/[name]-[hash]', outdir: 'out', metafile: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  return r.outputFiles;
}

// ---------- Studio frontend ----------
const front = path.join(dist, 'studio/frontend'); rm(front); fs.mkdirSync(path.join(front, 'assets/audio'), { recursive: true });
{
  const files = await bundle({ entry: path.join(web, 'src/main.js'), practice: false });
  let js, css;
  for (const f of files) {
    const rel = path.relative(path.join(process.cwd(), 'out'), f.path);
    if (rel.endsWith('.js')) js = f.contents; else if (rel.endsWith('.css')) css = f.text; else { fs.mkdirSync(path.dirname(path.join(front, rel)), { recursive: true }); fs.writeFileSync(path.join(front, rel), f.contents); }
  }
  const h = crypto.createHash('sha256').update(js).update(css).digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(front, `assets/game-${h}.js`), js);
  fs.writeFileSync(path.join(front, `assets/game-${h}.css`), css.replaceAll('url("./assets/', 'url("./'));
  for (const s of sounds) fs.copyFileSync(path.join(web, 'public/audio', s), path.join(front, 'assets/audio', s));
  fs.copyFileSync(path.join(web, 'public/brand/spinfolio-logo.webp'), path.join(front, 'assets/spinfolio-logo.webp'));
  const buildJs = `window.FROSTBELL_BUILD=${JSON.stringify({ config: publicCfg, report: reportSummary, edition: 'studio' })};window.FROSTBELL_BUILD.audioUrl=function(n){return 'assets/audio/'+n+'.mp3'};`;
  fs.writeFileSync(path.join(front, 'assets/build.js'), buildJs);
  const html = template.replace('<!--LOGO-->', 'assets/spinfolio-logo.webp').replace('<!--STYLE-->', `<link rel="stylesheet" href="assets/game-${h}.css">`).replace('<!--BUILD-->', '<script src="assets/build.js"></script>').replace('<!--SCRIPT-->', `<script src="assets/game-${h}.js"></script>`);
  fs.writeFileSync(path.join(front, 'index.html'), html);
}

// ---------- Studio math (copy of the published files) ----------
const mathOut = path.join(dist, 'studio/math'); if (!fs.existsSync(path.join(root,'math/publish/index.json'))) fs.cpSync(mathOut,path.join(root,'math/publish'),{recursive:true});
rm(mathOut); fs.mkdirSync(mathOut, { recursive: true });
for (const f of fs.readdirSync(path.join(root, 'math/publish'))) fs.copyFileSync(path.join(root, 'math/publish', f), path.join(mathOut, f));

// ---------- Practice edition (single file) ----------
const pracDir = path.join(dist, 'practice'); rm(pracDir); fs.mkdirSync(pracDir, { recursive: true });
{
  const entry = path.join(web, 'src/practice_entry.js');
  fs.writeFileSync(entry, "import './practice_setup.js';\nimport './main.js';\n");
  const files = await bundle({ entry, practice: true });
  fs.rmSync(entry);
  const js = files.find(f => f.path.endsWith('.js')).text, css = files.find(f => f.path.endsWith('.css')).text;
  const audio = Object.fromEntries(sounds.map(s => [s.replace('.mp3', ''), 'data:audio/mpeg;base64,' + fs.readFileSync(path.join(web, 'public/audio', s)).toString('base64')]));
  const buildJs = `window.FROSTBELL_BUILD=${JSON.stringify({ config, report: reportSummary, edition: 'practice' })};window.__FB_AUDIO=${JSON.stringify(audio)};window.FROSTBELL_BUILD.audioUrl=function(n){return window.__FB_AUDIO[n]};`;
  const html = template.replace('<!--LOGO-->', 'data:image/webp;base64,' + fs.readFileSync(path.join(web, 'public/brand/spinfolio-logo.webp')).toString('base64')).replace('<!--STYLE-->', `<style>${css}</style>`).replace('<!--BUILD-->', `<script>${buildJs}</script>`).replace('<!--SCRIPT-->', () => `<script>${js.replaceAll('</script', '<\\/script')}</script>`);
  fs.writeFileSync(path.join(pracDir, 'Frostbell-Fortune.html'), html);
}
const size = p => (fs.statSync(p).size / 1048576).toFixed(2) + ' MB';
console.log('studio frontend:', fs.readdirSync(front), fs.readdirSync(path.join(front, 'assets')).length, 'assets');
console.log('practice:', size(path.join(pracDir, 'Frostbell-Fortune.html')));

// Manifest covers only the two upload roots, in stable path order.
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(f=>f.isDirectory()?walk(path.join(d,f.name)):[path.join(d,f.name)]);
const manifest=[...walk(front),...walk(mathOut)].sort().map(f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')+'  '+path.relative(path.join(dist,'studio'),f).split(path.sep).join('/'));
fs.writeFileSync(path.join(dist,'studio/SHA256SUMS.txt'),manifest.join('\n')+'\n');
