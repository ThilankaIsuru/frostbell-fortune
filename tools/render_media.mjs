// Renders media/: background (bright environment), foreground (transparent PNG), 3:4 tile and 16:9 cover.
import { chromium } from '../web/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname; fs.mkdirSync(root + 'media', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const jobs = [['bg', 1920, 1080, 'background-1920x1080.png'], ['fg', 1200, 1200, 'foreground-1200x1200.png'], ['tile', 816, 1092, 'tile-3x4-816x1092.png'], ['cover', 1280, 720, 'cover-16x9-1280x720.png']];
for (const [kind, w, h, file] of jobs) {
  if(process.argv[2] && process.argv[2]!==kind)continue;
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => console.error(kind, e.message));
  await page.goto(`file://${root}web/dev/art.html?kind=${kind}&capture=1`,{timeout:140000});
  await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: root + 'media/' + file, omitBackground: kind === 'fg' });
  await page.close(); console.log('wrote', file);
}
await browser.close();
