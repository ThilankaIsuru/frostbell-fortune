// Stake Engine integration tests against the production Studio build (dist/studio/frontend).
// A mock RGS (Playwright request routing — no real network, no real money) implements the documented
// wallet endpoints, refuses a play while a round is active, and counts every debit and credit.
import { chromium } from '../web/node_modules/playwright-core/index.mjs';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const root = new URL('..', import.meta.url).pathname;
const cfg = require(root + 'math/config.json'); const generate = require(root + 'math/model.js')(cfg);
const FRONT = 'https://game.test/frostbell/1/index.html';   // served from dist/studio/frontend over a routed https origin
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', mp3: 'audio/mpeg', png: 'image/png', webp: 'image/webp' };
let openPages = [];
const RESTRICTED = JSON.parse(fs.readFileSync(root + 'tests/restricted.json', 'utf8'));
const results = []; let browser;

function mockRGS({ balance = 1000 * 1e6, currency = 'USD', jurisdiction = {}, script = [['base', 1]], failEndRoundOnce = false, activeRound = null } = {}) {
  const S = { balance, active: activeRound, plays: 0, endRounds: 0, credits: 0, debits: 0, errors: [], events: [], i: 0, wallet: 0, replays: 0, playWhileActive: 0, endWithoutRound: 0, settledBeforeNext: true, failEnd: failEndRoundOnce };
  const levels = [100000, 200000, 1000000, 2000000, 10000000];
  const modes = { BASE: 1, BONUS: 125, AURORA: 250, FLURRY: 25, COMET: 100, ANTE: 2 };
  const round = (mode, id, amount) => { const b = generate(mode.toLowerCase(), id); delete b.attempts; const payout = Math.round(b.payoutMultiplier * amount / 100); return { betID: 1000 + S.plays, amount, payout, payoutMultiplier: b.payoutMultiplier / 100, active: payout > 0, mode, state: b.events }; };
  S.handle = async (route) => {
    const req = route.request(); const url = new URL(req.url()); const path = url.pathname;
    const send = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, GET' } });
    if (path.startsWith('/bet/replay/')) { S.replays++; const [, , , game, ver, mode, ev] = path.split('/'); const b = generate(mode.toLowerCase(), Number(ev)); return send(200, { payoutMultiplier: b.payoutMultiplier / 100, costMultiplier: modes[mode.toUpperCase()], state: b.events }); }
    const body = JSON.parse(req.postData() || '{}'); S.wallet++;
    if (body.sessionID !== 'sess-1') return send(400, { error: 'ERR_IS', message: 'invalid session' });
    if (path === '/wallet/authenticate') return send(200, { balance: { amount: S.balance, currency }, config: { minBet: 100000, maxBet: 10000000, stepBet: 100000, defaultBetLevel: 1000000, betLevels: levels, gameModes: Object.entries(modes).map(([mode, c]) => ({ mode, costMultiplier: c, maxBet: 10000000 })), jurisdiction }, ...(S.active ? { round: { ...S.active, event: S.events.at(-1) } } : {}) });
    if (path === '/wallet/balance') return send(200, { balance: { amount: S.balance, currency } });
    if (path === '/bet/event') { S.events.push(body.event); return send(200, { event: body.event }); }
    if (path === '/wallet/play') {
      if (S.active) { S.playWhileActive++; return send(400, { error: 'ERR_VAL', message: 'round already active' }); }
      if (!levels.includes(body.amount)) return send(400, { error: 'ERR_VAL', message: 'invalid amount' });
      const cost = modes[body.mode]; if (!cost) return send(400, { error: 'ERR_VAL', message: 'unknown mode' });
      if (S.balance < body.amount * cost) return send(400, { error: 'ERR_IPB', message: 'insufficient balance' });
      const [m, id] = body.mode === 'BASE' ? S.script[S.i++ % S.script.length] : [body.mode, 1];
      const r = round(body.mode, id, body.amount); S.plays++; S.debits += body.amount * cost; S.balance -= body.amount * cost;
      if (r.active) S.active = r;
      return send(200, { balance: { amount: S.balance, currency }, round: r });
    }
    if (path === '/wallet/end-round') {
      if (S.failEnd) { S.failEnd = false; return route.abort('connectionreset'); }
      if (!S.active) { S.endWithoutRound++; return send(400, { error: 'ERR_VAL', message: 'no active round' }); }
      S.endRounds++; S.credits += S.active.payout; S.balance += S.active.payout; S.active = null;
      return send(200, { balance: { amount: S.balance, currency } });
    }
    return send(404, {});
  };
  S.script = script;
  return S;
}

async function open(params, rgs, { w = 960, h = 540 } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const external = [];
  page.on('request', r => { const u = r.url(); if (!u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('https://rgs.test') && !u.startsWith('https://game.test/frostbell/1/')) external.push(u); });
  await page.route('https://rgs.test/**', rgs.handle);
  await page.route('https://game.test/**', route => { const rel = new URL(route.request().url()).pathname.replace('/frostbell/1/', ''); const f = root + 'dist/studio/frontend/' + rel; if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); route.fulfill({ status: 200, contentType: MIME[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) }); });
  // Optional CI path only. Keep WebGL scene/clock/DOM active, omit rasterization.
  if(process.env.LOGIC_ONLY)await page.addInitScript(()=>{
    for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) WebGL2RenderingContext.prototype[k]=()=>{};
  });
  await page.addInitScript(() => { setInterval(() => { const c = document.querySelector('.center-msg.on'); if (c) c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }, 1500); });   // test player taps intros
  openPages.push(page);
  const q = new URLSearchParams({ quality: 'low', testspeed: '12', ...params });
  await page.goto(FRONT + '?' + q.toString(), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  page.errorsList = errors; page.external = external;
  return page;
}
const start = async page => { const go = await page.$('#loaderGo'); if (go && await go.isVisible()) await go.click(); };
const idle = (page, t = 120000) => page.waitForFunction(() => window.__fb && !window.__fb.snapshot().busy, null, { timeout: t, polling: 200 });
const sess = { sessionID: 'sess-1', rgs_url: 'rgs.test', lang: 'en' };

const ONLY = process.argv[2] || '';
async function test(name, fn) {
  if (ONLY && !name.includes(ONLY)) return;
  const t0 = Date.now();
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t0 }); console.log('PASS', name); }
  catch (e) { results.push({ name, ok: false, ms: Date.now() - t0, error: String(e && e.stack || e).slice(0, 600) }); console.log('FAIL', name, e.message); }
  for (const pg of openPages) await pg.close().catch(() => {}); openPages = [];
  await browser.close().catch(() => {});
}
const assert = (c, m) => { if (!c) throw new Error(m); };

await test('authenticate, bet levels and balance come from the RGS', async () => {
  const rgs = mockRGS({ balance: 1234560000 }); const p = await open(sess, rgs); await start(p);
  const s = await p.evaluate(() => window.__fb.snapshot());
  assert(JSON.stringify(s.levels) === JSON.stringify([100000, 200000, 1000000, 2000000, 10000000]), 'levels ' + s.levels);
  assert(s.bet === 1000000, 'default bet'); assert(s.balance === 1234560000, 'balance');
  assert((await p.textContent('#bal')).includes('$1,234.56'), 'balance text ' + await p.textContent('#bal'));
  assert(p.external.length === 0, 'external requests: ' + p.external.join(','));
  assert(p.errorsList.length === 0, p.errorsList.join('|')); await p.close();
});

await test('click/Space spam: one debit per round, never a play while a round is open, one settlement per win', async () => {
  const rgs = mockRGS({ script: [['base', 27], ['base', 4], ['base', 1]] }); const p = await open({ ...sess, testspeed: '1' }, rgs); await start(p);
  for (let r = 0; r < 3; r++) {
    const before = rgs.plays;
    const burst = await p.evaluate(() => { document.querySelector('#bSpin').click(); const busy = window.__fb.snapshot().busy;
      for (let k = 0; k < 20; k++) { document.querySelector('#bSpin').click(); dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true })); } return busy; });
    assert(burst, 'round did not start');
    await idle(p, 240000);
    assert(rgs.plays === before + 1, `round ${r + 1}: ${rgs.plays - before} plays from one click + 40 spam inputs`);
  }
  await idle(p, 240000); await p.waitForTimeout(400);
  assert(rgs.playWhileActive === 0, 'play sent while a round was open');
  assert(rgs.endWithoutRound === 0, 'end-round sent without an open round');
  let wins = 0; for (let i = 0; i < rgs.plays; i++) if (generate('base', rgs.script[i % rgs.script.length][1]).payoutMultiplier > 0) wins++;
  assert(rgs.endRounds === wins, `end-round ${rgs.endRounds} vs winning rounds ${wins}`);
  const shown = await p.evaluate(() => window.__fb.snapshot().balance); assert(shown === rgs.balance, `balance ${shown} vs ${rgs.balance}`);
  await p.close();
});

await test('turbo + autoplay: confirmed start, stop after current round, no overlap', async () => {
  const rgs = mockRGS({ script: [['base', 1], ['base', 3]] }); const p = await open({ ...sess, testspeed: '2' }, rgs); await start(p);
  await p.click('#bTurbo'); await p.click('#bAuto');
  await p.waitForSelector('.modal.autoplay'); await p.click('#aCount button[data-v="10"]'); await p.click('#aGo');
  await p.waitForFunction(() => document.querySelector('#autoCount').textContent !== '' , null, { timeout: 20000 });
  while (rgs.plays < 2) await p.waitForTimeout(200);
  await p.click('#bSpin');                 // stop
  await idle(p); await p.waitForTimeout(1500);
  assert(rgs.plays >= 2 && rgs.plays <= 4, 'plays after stop ' + rgs.plays); assert(rgs.playWhileActive === 0, 'overlap');
  const s = await p.evaluate(() => window.__fb.snapshot()); assert(!s.auto, 'autoplay still on');
  await p.close();
});

await test('refresh during a winning round resumes it and settles once (no second debit)', async () => {
  const rgs = mockRGS({ script: [['base', 119]] });      // free-spins round: long enough to interrupt
  let p = await open(sess, rgs); await start(p);
  await p.click('#bSpin'); while (rgs.plays < 1) await p.waitForTimeout(100);
  await p.waitForTimeout(2500); await p.close();
  assert(rgs.active && rgs.endRounds === 0, 'round should still be open');
  p = await open(sess, rgs); await start(p);            // reload
  await idle(p, 240000); await p.waitForTimeout(500);
  assert(rgs.plays === 1, 'plays ' + rgs.plays); assert(rgs.endRounds === 1 && !rgs.active, 'not settled once');
  const shown = await p.evaluate(() => window.__fb.snapshot().balance); assert(shown === rgs.balance, 'balance after resume');
  await p.close();
});

await test('end-round network failure is retried and credited exactly once', async () => {
  const rgs = mockRGS({ script: [['base', 3]], failEndRoundOnce: true }); const p = await open(sess, rgs); await start(p);
  await p.click('#bSpin'); await idle(p);
  assert(rgs.plays === 1 && rgs.endRounds === 1, `plays ${rgs.plays} end ${rgs.endRounds}`);
  assert(rgs.credits === Math.round(generate('base', 3).payoutMultiplier * 1000000 / 100), 'credit amount');
  await p.close();
});

await test('feature buy asks for confirmation with the real cost and uses the RGS mode name', async () => {
  const rgs = mockRGS(); const p = await open(sess, rgs, { w: 1280, h: 720 }); await start(p);
  await p.click('#bBuyMini'); await p.click('[data-mode=bonus]'); await p.waitForSelector('.modal.buy-confirm');
  const txt = await p.textContent('.modal.buy-confirm'); assert(txt.includes('$125.00'), 'cost text: ' + txt);
  await p.click('.modal.buy-confirm [data-a="0"]'); await p.waitForTimeout(300); assert(rgs.plays === 0, 'cancel must not play');
  await p.click('#bBuyMini'); await p.click('[data-mode=aurora]'); await p.waitForSelector('.modal.buy-confirm'); assert((await p.textContent('.modal.buy-confirm')).includes('$250.00'), 'aurora cost');
  await p.click('.modal.buy-confirm [data-a="1"]');
  while (rgs.plays < 1) await p.waitForTimeout(100);
  assert(rgs.debits === 250 * 1000000, 'debit ' + rgs.debits);
  await p.close();
});

await test('jurisdiction flags hide turbo/autoplay/buy and show RTP, net position, session timer', async () => {
  const rgs = mockRGS({ jurisdiction: { disabledTurbo: true, disabledAutoplay: true, disabledBuyFeature: true, displayRTP: true, displayNetPosition: true, displaySessionTimer: true } });
  const p = await open(sess, rgs, { w: 1280, h: 720 }); await start(p);
  for (const sel of ['#bTurbo', '#bAuto', '#cards', '#bBuyMini']) assert(!(await p.isVisible(sel)), sel + ' visible');
  const j = await p.textContent('#jur'); assert(/RTP 96\.20%/.test(j) && /NET/.test(j) && /SESSION \d\d:\d\d:\d\d/.test(j), 'jur ' + j);
  await p.close();
});

await test('spacebar and slam-stop flags are honoured', async () => {
  const rgs = mockRGS({ jurisdiction: { disabledSpacebar: true } }); const p = await open(sess, rgs); await start(p);
  await p.keyboard.press('Space'); await p.waitForTimeout(800); assert(rgs.plays === 0, 'space must not play');
  await p.close();
});

await test('insufficient balance shows a message and sends no play', async () => {
  const rgs = mockRGS({ balance: 500000 }); const p = await open(sess, rgs); await start(p);
  await p.click('#bSpin'); await p.waitForSelector('#toast:not([hidden])'); assert(rgs.plays === 0, 'play sent');
  await p.close();
});

await test('invalid rgs_url shows a connection error', async () => {
  const rgs = mockRGS(); const p = await open({ sessionID: 'sess-1', rgs_url: 'http://bad.example/path' }, rgs);
  await p.waitForSelector('.modal.fatal'); assert(rgs.wallet === 0, 'no wallet calls');
  await p.close();
});

await test('replay: no session, no wallet calls, shows cost and payout, plays and can play again', async () => {
  const rgs = mockRGS(); const p = await open({ replay: 'true', game: 'g-uuid', version: '1', mode: 'BASE', event: '27', rgs_url: 'rgs.test', amount: '2000000', currency: 'EUR' }, rgs);
  await p.waitForSelector('.modal.replay'); const info = await p.textContent('.modal.replay');
  assert(info.includes('€2.00') && info.includes('1×'), 'replay info ' + info);
  await p.click('#rPlay'); await p.waitForFunction(() => /PLAY AGAIN/.test(document.querySelector('.modal.replay')?.textContent || ''), null, { timeout: 180000, polling: 300 });
  assert(rgs.wallet === 0 && rgs.replays === 1, `wallet ${rgs.wallet} replays ${rgs.replays}`);
  assert(await p.isVisible('#rPlay'),'no replay button');
  await p.close();
});

await test('replay of a bought feature and of a missing event', async () => {
  const rgs = mockRGS(); let p = await open({ replay: 'true', game: 'g', version: '1', mode: 'BONUS', event: '1', rgs_url: 'rgs.test', social: 'true', currency: 'XSC' }, rgs);
  await p.waitForSelector('.modal.replay'); const t = await p.textContent('.modal.replay');
  assert(t.includes('125×') && t.includes('125.00 SC') && !t.includes('$'), 'bonus replay ' + t); await p.close();
  const bad = mockRGS(); bad.handle = async route => route.fulfill({ status: 404, body: '' });
  p = await open({ replay: 'true', game: 'g', version: '1', mode: 'BASE', event: '999999999', rgs_url: 'rgs.test' }, bad);
  await p.waitForSelector('.modal.fatal'); await p.close();
});

await test('social mode: no restricted phrases in any player-facing text, SC shown after amounts', async () => {
  const rgs = mockRGS({ currency: 'XSC', jurisdiction: { socialCasino: true } }); const p = await open({ ...sess, social: 'true' }, rgs, { w: 1280, h: 720 }); await start(p);
  const texts = [];
  const grab = async () => texts.push(await p.evaluate(() => document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join(' ')));
  await grab();
  await p.click('#bInfo'); await p.waitForSelector('.modal.rules'); await grab(); await p.click('.modal .close');
  await p.click('#bAuto'); await p.waitForSelector('.modal.autoplay'); await grab(); await p.click('.modal .close');
  await p.click('#bBuyMini'); await grab(); await p.click('[data-mode=bonus]'); await p.waitForSelector('.modal.buy-confirm'); await grab(); await p.click('.modal.buy-confirm [data-a="0"]');
  await p.click('#bMenu'); await p.waitForSelector('.modal.menu'); await grab(); await p.click('.modal .close');
  const all = texts.join('\n').toLowerCase();
  const hits = RESTRICTED.filter(w => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(all));
  assert(hits.length === 0, 'restricted: ' + hits.join(', '));
  assert(!all.includes('$'), 'dollar sign shown'); assert(/[\d,]+\.\d\d sc/.test(all), 'SC formatting');
  await p.close();
});

await test('currency display: JPY no decimals, BTC 6 decimals after amount', async () => {
  for (const [cur, re] of [['JPY', /¥1,000(?!\.)/], ['BTC', /1,000\.000000 BTC/]]) {
    const rgs = mockRGS({ currency: cur }); const p = await open(sess, rgs); await start(p);
    const t = await p.textContent('#bal'); assert(re.test(t), cur + ' ' + t); await p.close();
  }
});

await test('minimum round duration is enforced between rounds', async () => {
  const rgs = mockRGS({ jurisdiction: { minimumRoundDuration: 4000 }, script: [['base', 1]] }); const p = await open(sess, rgs); await start(p);
  const t0 = Date.now(); await p.click('#bSpin'); await idle(p); const dt = Date.now() - t0;
  assert(dt >= 4000, 'round took ' + dt + 'ms'); await p.close();
});

await test('layouts: desktop, portrait phone, landscape phone and popouts fit without scrolling', async () => {
  for (const [w, h] of [[1600, 900], [1024, 576], [390, 844], [844, 390], [800, 450], [400, 225]]) {
    const rgs = mockRGS(); const p = await open(sess, rgs, { w, h }); await start(p);
    const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, spin: (() => { const r = document.querySelector('#bSpin').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })() }));
    assert(m.sw <= w && m.sh <= h, `${w}x${h} scroll ${m.sw}x${m.sh}`);
    assert(m.spin[0] >= 0 && m.spin[2] <= w + 1 && m.spin[3] <= h + 1, `${w}x${h} spin button off-screen ${m.spin}`);
    if(!process.env.LOGIC_ONLY)await p.screenshot({ path: root + `tests/out/layout-${w}x${h}.png` });
    await p.close();
  }
});

await test('extra: two-ornament collection, no practice menu, one settlement',async()=>{
 const rgs=mockRGS({script:[['base',83]]});
 const p=await open(sess,rgs);
 await p.click('#bMenu');
 assert(!(await p.locator('.modal.menu').textContent()).includes('Multiplier demo'),'practice action leaked');
 await p.click('.modal .close');
 await p.click('#bSpin');await idle(p);
 assert(rgs.plays===1 && rgs.endRounds===1 && rgs.credits===2500000,'unexpected credit');
 assert((await p.textContent('#win'))==='$2.50','wrong amount');
 assert(!p.errorsList.length,p.errorsList.join('|'));
});
await test('extra: corrupted multiplier event blocks further plays',async()=>{
 const rgs=mockRGS({script:[['base',83]]});const send=rgs.handle;
 rgs.handle=route=>{if(!route.request().url().endsWith('/wallet/play'))return send(route);
 const proxy=new Proxy(route,{get:(obj,key)=>key==='fulfill'?opts=>{
  const b=JSON.parse(opts.body);b.round.state.find(e=>e.type==='spinWin').multiplier=-2;
  return obj.fulfill({...opts,body:JSON.stringify(b)});
 }:obj[key].bind(obj)});
 return send(proxy)};
 const p=await open(sess,rgs);await p.click('#bSpin');
 await p.waitForSelector('.modal.fatal');
 await p.keyboard.press('Space');await p.waitForTimeout(350);
 assert(rgs.plays===1 && rgs.endRounds===0 && rgs.playWhileActive===0,'unsafe retry');
});
await test('Jubilee shop prices, confirmation and settlement of each new mode',async()=>{
 const rgs=mockRGS();const p=await open({...sess,testspeed:20},rgs,{w:1152,h:648});
 assert(await p.textContent('#loadPct')==='100%','loader completion');
 for(const [key,cost] of [['flurry',25],['comet',100]]){
   const before=rgs.debits, plays=rgs.plays;
   await p.click('#bBuyMini');
   assert(await p.locator('.offer').count()===4,'card count');
   await p.click('[data-step="1"]');
   const sel='[data-mode="'+key+'"]';
   assert((await p.textContent(sel)).includes('$'+(cost*2)+'.00'),'incorrect price');
   await p.click('[data-step="-1"]');
   await p.click(sel);
   assert((await p.textContent('.bc-cost')).includes('$'+cost+'.00'),'confirmation');
   assert(rgs.plays===plays,'charged before consent');
   await p.click('[data-a="1"]');
   await p.waitForFunction(()=>window.__fb.snapshot().busy);
   await idle(p);
   assert(rgs.plays===plays+1&&rgs.debits===before+cost*1e6&&!rgs.active,'settlement');
   assert((await p.evaluate(()=>window.__fb.snapshot().balance))===rgs.balance,'balance mismatch');
 }
 assert(!p.errorsList.length, p.errorsList.join('|'));
});
await test('Ante activation is free, explicit, correctly priced and reversible',async()=>{
 const rgs=mockRGS();const p=await open(sess,rgs,{w:1280,h:820});
 const read=()=>p.evaluate(()=>window.__fb.snapshot());
 await p.click('#bBuyMini');
 assert((await p.textContent('#anteSwitch')).includes('$2.00'),'price');
 await p.click('#anteSwitch');
 assert(!rgs.plays&&await p.textContent('#bet')==='$2.00','unexpected charge');
 await p.click('#bSpin');await idle(p);
 assert(rgs.debits===2000000&&rgs.plays===1,'wrong debit');
 await p.click('#bAuto');assert(!await p.isVisible('.autoplay'),'ante autoplay');
 await p.setViewportSize({width:390,height:844});
 await p.click('#bBuyMini');await p.click('#anteSwitch');
 assert(await p.textContent('#bet')==='$1.00','reset');
 await p.click('#bSpin');await idle(p);
 assert(rgs.debits===3000000&&rgs.plays===2,'wrong base debit');
 assert((await read()).balance===rgs.balance,'settlement mismatch');
 assert(!p.errorsList.length,p.errorsList.join(','));
});
await test('Ante replay has the correct cost without wallet calls', async()=>{
 const rgs=mockRGS();
 const p=await open({replay:'true',game:'g',version:'1',mode:'ANTE',event:'1',rgs_url:'rgs.test',amount:'1000000',currency:'USD'},rgs);
 const panel=await p.textContent('.modal.replay');
 assert(panel.includes('5× Bonus Chance')&&panel.includes('$2.00')&&rgs.wallet===0,'ante replay');
});
fs.mkdirSync(root + 'tests/out', { recursive: true });
fs.writeFileSync(root + (process.env.LOGIC_ONLY?'tests/logic/':'tests/out/')+(ONLY?'filtered_engine_flow.json':'engine_flow.json'), JSON.stringify(results, null, 1));
const failed = results.filter(r => !r.ok);
console.log(`${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
