// Runs web/dev/export.html in headless Chrome and writes art/models/*.glb
import { chromium } from '../web/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', e => console.error('pageerror', e.message));
await page.goto('file://' + root + 'web/dev/export.html');
await page.waitForFunction(() => window.__ready);
const files = await page.evaluate(() => window.exportAll());
fs.mkdirSync(root + 'art/models', { recursive: true });
for (const [name, b64] of Object.entries(files)) fs.writeFileSync(root + `art/models/${name}.glb`, Buffer.from(b64, 'base64'));
console.log(Object.keys(files).length, 'models written');
await browser.close();
