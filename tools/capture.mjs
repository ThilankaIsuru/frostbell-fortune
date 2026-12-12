// Headless-Chrome capture: node tools/capture.mjs <url-or-file> <out.png> [width] [height] [waitMs] [js-to-eval-before-shot]
import { chromium } from '../web/node_modules/playwright-core/index.mjs';
const [, , target, out, w = '1600', h = '900', wait = '1500', pre = ''] = process.argv;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const logs = [];
page.on('console', m => logs.push(m.type() + ': ' + m.text()));
page.on('pageerror', e => logs.push('pageerror: ' + e.message));
const url = target.startsWith('http') || target.startsWith('file:') ? target : 'file://' + target;
await page.goto(url);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 }).catch(e => logs.push('ready timeout'));
if (pre) await page.evaluate(pre);
await page.waitForTimeout(+wait);
await page.screenshot({ path: out });
console.log(logs.slice(-30).join('\n'));
await browser.close();
