// Scripted browser session for visual checks.
// node tools/drive.mjs <url> <outPrefix> <w> <h> '<json steps>'
// steps: ["click:#sel"], ["wait:ms"], ["shot:name"], ["key:Space"], ["eval:js"], ["until:js-expr:timeoutMs"]
import { chromium } from '../web/node_modules/playwright-core/index.mjs';
const [, , target, prefix, w = '1600', h = '900', stepsJson = '[]'] = process.argv;
const steps = JSON.parse(stepsJson);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 700 });
const logs = [];
page.on('console', m => { if (m.type() !== 'debug') logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
page.on('requestfailed', r => logs.push('REQFAILED: ' + r.url().slice(0, 120)));
const url = /^(https?|file):/.test(target) ? target : 'file://' + target;
await page.goto(url);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
for (const s of steps) {
  const [cmd, ...rest] = s.split(':'); const arg = rest.join(':');
  if (cmd === 'click') await page.click(arg, { timeout: 20000 }).catch(e => logs.push('click failed ' + arg));
  else if (cmd === 'wait') await page.waitForTimeout(+arg);
  else if (cmd === 'shot') await page.screenshot({ path: `${prefix}-${arg}.png` });
  else if (cmd === 'key') await page.keyboard.press(arg);
  else if (cmd === 'eval') logs.push('eval: ' + JSON.stringify(await page.evaluate(arg)));
  else if (cmd === 'until') { const i = arg.lastIndexOf(':'); const ok = await page.waitForFunction(arg.slice(0, i), null, { timeout: +arg.slice(i + 1), polling: 250 }).then(() => true, () => false); logs.push('until ' + arg.slice(0, 60) + ' -> ' + ok); }
}
console.log(logs.filter(l => !/GPU stall|GL Driver/.test(l)).slice(-40).join('\n'));
await browser.close();
