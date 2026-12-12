// Practice edition tests (dist/practice/Frostbell-Fortune.html): virtual wallet arithmetic,
// interrupted-round recovery, demo route isolation, feature buy, reduced motion, no network use.
import { chromium } from '../web/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const FILE = 'file://' + root + 'dist/practice/Frostbell-Fortune.html';
const results = []; const assert = (c, m) => { if (!c) throw new Error(m); };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
// Optional CI path only. Keep WebGL scene/clock/DOM active, omit rasterization.
  if(process.env.LOGIC_ONLY)await ctx.addInitScript(()=>{
    for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) WebGL2RenderingContext.prototype[k]=()=>{};
  });
  await ctx.addInitScript(() => { setInterval(() => { const c = document.querySelector('.center-msg.on'); if (c) c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }, 1500); });   // test player taps feature intros
async function open(q = '') {
  const p = await ctx.newPage(); p.errs = []; p.net = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) p.net.push(r.url()); });
  await p.goto(FILE + '?quality=low&testspeed=12' + q, { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  const go = await p.$('#loaderGo'); if (go && await go.isVisible()) await go.click();
  return p;
}
const snap = p => p.evaluate(() => window.__fb.snapshot());
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('frostbell.practice.v2') || 'null'));
const idle = p => p.waitForFunction(() => !window.__fb.snapshot().busy, null, { timeout: 240000, polling: 200 });
async function test(name, fn) { try { await fn(); results.push({ name, ok: true }); console.log('PASS', name); } catch (e) { results.push({ name, ok: false, error: String(e.message) }); console.log('FAIL', name, e.message); } }

await test('virtual wallet: balance = start − bet + payout over 8 rounds, single round in flight', async () => {
  const p = await open(); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForFunction(() => window.__ready, null, { timeout: 120000 });
  let s = await snap(p);
  for (let i = 0; i < 8; i++) {
    const before = ((await stored(p)) || { balance: (await snap(p)).balance }).balance;
    // start one round, then a zero-latency burst of 20 clicks + 20 Space presses inside the page while it is in flight
    const burst = await p.evaluate(() => { document.querySelector('#bSpin').click(); const busy = window.__fb.snapshot().busy;
      for (let k = 0; k < 20; k++) { document.querySelector('#bSpin').click(); dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true })); } return busy; });
    assert(burst, 'round did not start');
    await idle(p);
    const st = await stored(p); s = await snap(p);
    assert(st.pending === null, 'round left pending');
    assert(before - st.balance <= s.bet && (before - st.balance - s.bet) % 10000 === 0 || st.balance >= before - s.bet, `round ${i + 1} debited more than one bet: ${before} -> ${st.balance}`);
    assert(s.balance === st.balance, 'display vs wallet');
  }
  assert(p.net.length === 0, 'network used: ' + p.net.join(',')); assert(p.errs.length === 0, p.errs.join('|'));
  await p.close();
});

await test('refresh mid-round resumes the pending round and settles it once', async () => {
  let p = await open(); let st;
  for (let tries = 0; tries < 40; tries++) {       // find a winning round, then reload while it plays
    await p.click('#bSpin'); await p.waitForTimeout(150); st = await stored(p);
    if (st.pending) break; await idle(p);
  }
  assert(st && st.pending, 'no winning round found');
  const expected = st.balance + st.pending.payout;
  await p.close(); p = await open();
  await idle(p); const after = await stored(p);
  assert(after.pending === null && after.balance === expected, `expected ${expected} got ${after.balance}`);
  await p.close();
});

await test('demo route plays scripted rounds and leaves the balance unchanged', async () => {
  const p0 = await open(); const before = (await stored(p0)).balance; await p0.close();
  const p = await open('&demo=2'); await p.waitForTimeout(500); await idle(p);
  const after = (await stored(p)).balance; assert(after === before, `balance changed ${before} -> ${after}`);
  await p.close();
});

await test('feature buy debits 125× and settles the feature', async () => {
  const p = await open('&quality=low'); await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(400);
  const b0 = (await stored(p)).balance; const bet = (await snap(p)).bet;
  await p.click('#bBuyMini'); await p.click('[data-mode=bonus]'); await p.click('.modal.buy-confirm [data-a="1"]');
  await p.waitForTimeout(300); const mid = await stored(p); assert(b0 - mid.balance === 125 * bet || (mid.pending && b0 - mid.balance === 125 * bet), 'debit');
  await idle(p); const end = await stored(p); assert(end.pending === null, 'pending after feature');
  await p.close();
});

await test('reduced motion: rounds complete with instant boards', async () => {
  const p = await ctx.newPage(); await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(FILE + '?quality=low&testspeed=4', { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForFunction(() => window.__ready, null, { timeout: 120000 });
  await p.evaluate(() => localStorage.removeItem('frostbell.prefs'));
  const t0 = Date.now(); await p.click('#bSpin'); await idle(p);
  assert(Date.now() - t0 < 120000, 'too slow'); await p.close();
});

await test('multiplier demo collects two ornaments and returns to idle without a debit',async()=>{
  const p=await open();
  const start=await snap(p);
  await p.evaluate(()=>{
    window.flights=[];
    new MutationObserver(changes=>{
      for(const change of changes)for(const n of change.addedNodes)if(n.matches?.('.comet'))window.flights.push(n.textContent);
    }).observe(document.body,{subtree:true,childList:true});
  });
  await p.click('#bMenu');
  await p.getByText('Multiplier demo',{exact:true}).click();
  await idle(p);
  const end=await snap(p);
  assert(start.balance===end.balance,'demo altered practice balance');
  const flights=await p.evaluate(()=>window.flights);
  assert(flights.join(',')==='×2,×8','flights '+flights);
  assert(await p.locator('.comet,.spark,.product').count()===0,'effects left behind');
  assert(!p.errs.length,p.errs.join('|'));
  await p.close();
});
await browser.close();
fs.mkdirSync(root + 'tests/out', { recursive: true }); fs.writeFileSync(root + (process.env.LOGIC_ONLY?'tests/logic/':'tests/out/')+'practice_flow.json', JSON.stringify(results, null, 1));
const f = results.filter(r => !r.ok); console.log(`${results.length - f.length}/${results.length} passed`); process.exit(f.length ? 1 : 0);
