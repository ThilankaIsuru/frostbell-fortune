import { names,details } from './core/features.js';
// Frostbell Fortune — game controller. Owns the round lifecycle and guarantees one round in flight:
// a single `busy` lock gates every play request, so Turbo, Autoplay, Space, refresh and repeated
// clicks cannot start a second debit; end-round is called once per active round.
import './ui/styles.css';
import { clock } from './core/anim.js';
import { createAudio } from './core/audio.js';
import { createPlatform, launch, PlatformError } from './core/platform.js';
import { makeStrings } from './core/strings.js';
import { format, API } from './core/money.js';
import { createStage } from './scene/stage.js';
import { pickQuality } from './scene/renderer.js';
import { symbolInstance, ornament, SYMBOL_NAMES } from './scene/models.js';
import { createHUD } from './ui/hud.js';
import { rulesHTML } from './ui/rules.js';
import { createSequencer } from './game/sequencer.js';

const BUILD = window.FROSTBELL_BUILD;            // injected: { config, report, offline?, audioUrl(name), practice }
const config = BUILD.config;
const social = launch.get('social') === 'true';
const S = {...makeStrings(social)};
const $ = s => document.querySelector(s);
const loader = $('#loader'), bar = $('#loaderBar');
// One driver for both the percentage and the bar. Never exceed a completed milestone.
let shown=0, milestone=0, ticking=false;
function setProgress(p){
  milestone=p*100;
  if(ticking)return;
  ticking=true;
  let last=performance.now();
  function tick(){
    const now=performance.now();
    const factor=state.reduced?1:Math.min(1,(now-last)/85);
    last=now;shown+=factor*(milestone-shown);
    if(milestone-shown<.45)shown=milestone;
    bar.style.transform='scaleX('+shown/100+')';
    $('#loadPct').textContent=Math.floor(shown)+'%';
    if(shown<milestone)requestAnimationFrame(tick);else ticking=false;
  }
  requestAnimationFrame(tick);
}
const state = {
  busy: false, balance: null, currency: 'USD', levels: [], betIndex: 0, modes: {}, jur: {},
  turbo: false, auto: null, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, sessionStart: Date.now(), startBalance: null,
  minRound: 0, kind: 'practice', replay: null, skipHandlers: [],
};
try { const s = JSON.parse(localStorage.getItem('frostbell.prefs') || '{}'); state.turbo = !!s.turbo; if (s.reduced != null) state.reduced = s.reduced; } catch {}
const savePrefs = () => { try { localStorage.setItem('frostbell.prefs', JSON.stringify({ turbo: state.turbo, reduced: state.reduced })); } catch {} };
const bet = () => state.levels[state.betIndex];
// Automated tests may run presentation faster (?testspeed=N). It only scales animation time.
const testSpeed = BUILD.edition==='practice'||location.hostname==='game.test' ? Math.min(20,Math.max(1,Number(launch.get('testspeed'))||1)):1;
const applySpeed = () => clock.setSpeed((state.turbo ? 1.9 : 1) * testSpeed);

async function boot() {
  const started=performance.now();
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  $('#hud').inert=true;
  setProgress(.08);
  await $('#studioLogo').decode().catch(()=>{});
  await paint();
  document.body.classList.toggle("low-motion",state.reduced);
  const platform = createPlatform(config, BUILD.offline);
  state.kind = platform.kind;
  const audio = createAudio(BUILD.audioUrl);
  const quality = pickQuality();
  const stage = createStage($('#scene'), { quality, sfx: (n, o) => audio.play(n, o), reducedMotion: () => state.reduced });
  setProgress(.3); await paint();
  const hud = createHUD($('#hud'), S, { currency: 'USD', onClick: (k) => onControl(k) });
  stage.warm(config.ornaments);
  setProgress(.55); await paint();
  // symbol renders for the paytable and feature cards (taken from the same 3D models)
  const art = { symbols: [], ornament: null, bonus: null, aurora: null };
  for (let i = 0; i < 10; i++) { art.symbols.push(stage.snapshot(symbolInstance(i), 128)); if(i===4){setProgress(.63);await paint();} }
  art.ornament = stage.snapshot(ornament(10), 128, { rotY: 0 });
  art.bonus = stage.snapshot(symbolInstance(9), 220, { rotY: -.15, dist: 2.1 });
  art.aurora = stage.snapshot(symbolInstance(8), 220, { rotY: -.2, dist: 2.1 });
  art.flurry=stage.snapshot(symbolInstance(6),220,{rotY:.12,dist:2.1});
  art.comet=stage.snapshot(symbolInstance(5),220,{rotY:.12,dist:2.1});
  setProgress(.7);

  const ctx = {
    stage, hud, audio, S, config,
    currency: () => state.currency, turbo: () => state.turbo, reducedMotion: () => state.reduced,
    autoContinue: () => !!state.auto || state.kind === 'replay' || !!state.demo,
    progress: (v) => { if (state.kind !== 'replay' && !state.demo) platform.event(v); },
    onSkipOnce: fn=>{state.skipHandlers.push(fn);return ()=>{state.skipHandlers=state.skipHandlers.filter(x=>x!==fn);};},
  };
  const seq = createSequencer(ctx);

  // layout
  const relayout = () => { const L = stage.doLayout(innerWidth, innerHeight); hud.layout(L); };
  addEventListener('resize', relayout); relayout();
  stage.onMascotRing(k => audio.play('collect' + (Math.random() * 3 | 0), { gain: .35 * k, rate: .8 }));
  stage.board.set(attractBoard());
  stage.start();
  hud.banner.idle();

  // platform
  let init;
  try { init = await platform.init(); }
  catch (e) { $('#hud').inert=false; loader.hidden=true; loader.classList.add('done'); hud.fatal(errorText(e), { reload: state.kind !== 'replay' }); window.__ready = true; window.__fatal = e.code || 'ERR'; return; }
  setProgress(.9);
  state.currency = init.currency || 'USD'; hud.setCurrency(state.currency);
  if (state.currency === 'XSC' || state.currency === 'XGC') { /* social currencies are shown after the amount, never with $ */ }
  state.levels = init.betLevels; state.modes = init.modes; state.jur = init.jurisdiction || {};
  if (state.jur.socialCasino && !social) {
    Object.assign(S,makeStrings(true));
    $('#bBuyMini').setAttribute('aria-label',S.buyFeature);
    $('#bBuyMini span').innerHTML=S.buy+'<br>BONUS';
    $('.stat.bet label').textContent=S.bet;hud.banner.idle();
  }
  state.minRound = Math.max(0, Number(state.jur.minimumRoundDuration) || 0);
  if (state.jur.disabledTurbo) state.turbo = false;
  const pick = init.activeRound ? init.activeRound.amount : init.defaultBet;
  state.betIndex = Math.max(0, state.levels.indexOf(closest(state.levels, pick)));
  if (state.kind === 'practice') { const saved = Number(localStorage.getItem('frostbell.practice.bet')); if (!init.activeRound && state.levels.includes(saved)) state.betIndex = state.levels.indexOf(saved); }
  state.balance = init.balance; state.startBalance = init.balance;
  applySpeed();

  // jurisdiction-driven UI
  hud.hide('turbo', !!state.jur.disabledTurbo);
  hud.hide('auto', !!state.jur.disabledAutoplay || state.kind === 'replay');
  let ante=false;
  const buyAllowed = !state.jur.disabledBuyFeature && state.kind !== 'replay' && (state.modes.ante?.enabled || Object.keys(names).some(k=>state.modes[k]?.enabled));
  hud.hide('buy', !buyAllowed); hud.hide('cards', true);
  document.body.classList.toggle('replay-mode', state.kind === 'replay');
  const refreshJur = () => {
    const parts = [];
    if (state.jur.displayRTP) parts.push(`${S.rtp} ${(BUILD.report?.base?.exactRTPPercent ?? 96.2).toFixed(2)}%`);
    if (state.jur.displayNetPosition && state.balance != null && state.startBalance != null) parts.push(`${S.net} ${format(state.balance - state.startBalance, state.currency, 'balance')}`);
    if (state.jur.displaySessionTimer) { const s = Math.floor((Date.now() - state.sessionStart) / 1000); parts.push(`${S.session} ${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`); }
    hud.setJurisdiction(parts.join('  ·  '));
  };
  setInterval(refreshJur, 1000); refreshJur();
  const refreshBet = () => {
    if(ante && bet()>state.modes.ante.maxBet)ante=false;
    hud.setAnte(ante);
    hud.setBet(bet()*(ante?state.modes.ante.cost:1)); hud.setBetBounds(state.betIndex === 0, state.betIndex === state.levels.length - 1);
    if(buyAllowed) hud.shopIcon(art.comet);
    if (state.kind === 'practice') try { localStorage.setItem('frostbell.practice.bet', String(bet())); } catch {}
  };
  refreshBet(); hud.setBalance(state.balance); hud.setTurbo(state.turbo); hud.setMuted(audio.settings.muted); hud.setSpin('idle');

  // Decode the first press during the brand animation, without starting music.
  const firstCue = audio.primeSpin();
  // Do not allow input to leak through the fading brand screen.
  await pause(Math.max(0,(state.reduced ? 0 : 1720)-(performance.now()-started)));
  await Promise.race([firstCue,pause(350)]);
  setProgress(1);
  await pause(state.reduced?60:510);
  loader.classList.add('done');
  if(state.kind!=='replay'&&!init.activeRound){
    stage.board.welcome();stage.act('wave');stage.charge(.65);
  }
  await pause(state.reduced?0:470);
  loader.hidden=true; $('#hud').inert=false;
  if(state.kind!=='replay'){
    // primeSpin can finish decoding the score before the logo fades.
    // music() handles both a cached buffer and a pending decode.
    audio.music('music_base');
    const gestures=['pointerdown','pointerup','keydown','touchend'];
    const unlock=()=>{
      if(audio.unlock()) for(const key of gestures) window.removeEventListener(key,unlock,true);
    };
    for(const key of gestures) window.addEventListener(key,unlock,{capture:true,passive:true});
    }
  window.__ready=true;

  // read-only probe for the automated browser tests (exposes no way to influence a round)
  window.__fb = Object.freeze({ snapshot: () => ({ busy: state.busy, balance: state.balance, bet: bet(), levels: state.levels.slice(), kind: state.kind, turbo: state.turbo, auto: !!state.auto, layout: stage.layout.kind, win: document.querySelector('#win')?.textContent || '' }) });

  /* ---------------- round lifecycle ---------------- */
  const lockUI = (on) => { state.busy = on; hud.lockBet(on); hud.setCardsEnabled(!on); hud.setSpin(state.auto ? 'auto' : on ? 'busy' : 'idle'); };

  function stopForRecovery(e){
    stopAuto();lockUI(true);
    hud.fatal(errorText(e),{reload:true});
  }

  async function runRound(round, { resume = false, manual = false } = {}) {
    const t0 = performance.now();
    let fromSpin = 0;
    if (resume && round.event && /^fs\d+$/.test(round.event)) fromSpin = Number(round.event.slice(2));
    const total = await seq.play(round, { fromSpin, manual });
    if (state.kind === 'live' && round.payout != null && round.payout !== total) console.warn('round payout differs from events; balance follows the RGS');
    if (round.active) {
      try { const r = await platform.endRound(); if (r.balance != null) state.balance = r.balance; }
      catch (e) { state.balance = await platform.balance().catch(() => state.balance); hud.setBalance(state.balance); throw e; }
    }
    hud.setBalance(state.balance); refreshJur();
    const minMs = state.minRound - (performance.now() - t0);
    if (minMs > 0) await new Promise(r => setTimeout(r, minMs));
    return total;
  }

  async function play(modeKey, manual = false) {
    if (state.busy) return null;                      // the single in-flight guard
    const m = state.modes[modeKey]; if (!m || !m.enabled) return null;
    const amount = bet(), cost = amount * m.cost;
    if (state.balance != null && state.balance < cost) { hud.toast(['base','ante'].includes(modeKey) ? S.insufficient : S.insufficientBuy, 'err'); stopAuto(); return null; }
    if (amount > m.maxBet) { hud.toast(S.err.ERR_VAL, 'err'); return null; }
    lockUI(true); audio.unlock();
    if (manual) audio.play('spin');
    let res;
    try { res = await platform.play(amount, m.name); }
    catch (e) { lockUI(false); hud.toast(errorText(e), 'err'); stopAuto(); if (['ERR_IS','ERR_ATE','ROUND','NET','ERR_GEN'].includes(e.code)) stopForRecovery(e); return null; }
    state.balance = res.balance; hud.setBalance(state.balance);
    let total = 0;
    try { total = await runRound(res.round, { manual }); }
    catch(e){stopForRecovery(e);return null;}
    lockUI(false);
    return { total, round: res.round, cost };
  }

  /* ---------------- autoplay ---------------- */
  function stopAuto() { if (state.auto) { state.auto = null; hud.setAutoCount(null); hud.setSpin(state.busy ? 'busy' : 'idle'); } }
  async function autoLoop() {
    const a = state.auto; const startBal = state.balance;
    while (state.auto === a && a.left > 0) {
      a.left--; hud.setAutoCount(a.left);
      const r = await play('base');
      if (!r || state.auto !== a) break;
      const fs = r.round.events.some(e => e.type === 'freeSpinTrigger');
      if (a.stopOnFeature && fs) break;
      if (a.stopWin && r.total >= a.stopWin * bet()) break;
      if (a.stopLoss && startBal != null && startBal - state.balance >= a.stopLoss * bet()) break;
      await clock.wait(.15);
    }
    if (state.auto === a) stopAuto();
  }

  /* ---------------- controls ---------------- */
  async function onControl(k) {
    if(hud.modalOpen())return;
    if (k !== 'bSpin' && state.kind === 'replay') return;
    audio.unlock();
    switch (k) {
      case 'bSpin':
        if (state.kind === 'replay') { if (state.busy) trySkip(); return; }
        if (state.auto) { stopAuto(); return; }
        if (state.busy) { trySkip(); return; }
        play(ante?'ante':'base', true); return;
      case 'bMinus': case 'bPlus':
        if (state.busy) return; audio.play('click');
        state.betIndex = Math.max(0, Math.min(state.levels.length - 1, state.betIndex + (k === 'bPlus' ? 1 : -1))); refreshBet(); return;
      case 'bTurbo': if (state.jur.disabledTurbo) return; state.turbo = !state.turbo; applySpeed(); hud.setTurbo(state.turbo); savePrefs(); audio.play('click'); return;
      case 'bSound': audio.setMuted(!audio.settings.muted); hud.setMuted(audio.settings.muted); return;
      case 'bAuto': {
        if (state.jur.disabledAutoplay) return;
        if(ante){hud.toast('Switch off 5× Chance in Bonus Modes before autoplay.');return;}
        if (state.auto) { stopAuto(); return; }
        if (state.busy) return;
        const cfg = await hud.autoplay({ jurisdiction: state.jur });
        if (!cfg || state.busy) return;
        state.auto = { ...cfg, left: cfg.rounds }; hud.setAutoCount(cfg.rounds); hud.setSpin('auto'); autoLoop(); return;
      }
      case 'bInfo': openRules(); return;
      case 'bMenu': openMenu(); return;
      case 'bBuyMini': if (!state.busy) openShop(); return;
      default:
        if (k.startsWith('buy:')) { if (!state.busy) confirmAndBuy(k.slice(4)); }
    }
  }
  function trySkip() {
    if (state.jur.disabledSlamstop) return;
    const h = state.skipHandlers.splice(0); if (h.length) { h.forEach(f => f()); return; }
    seq.hurry();
  }
  async function confirmAndBuy(key) {
    const m = state.modes[key]; if (!buyAllowed||!m?.enabled) return;
    const ok = await hud.confirmBuy({ key, name: names[key], desc: details(key,config), cost: format(bet() * m.cost, state.currency), art: art[key] });
    if (ok) { ante=false; refreshBet(); audio.play('buy'); play(key); } 
  }
  function openShop() {
    if(!buyAllowed||state.busy||state.auto||hud.modalOpen())return;
    audio.play('click');
    hud.shop({isAnte:()=>ante,toggle(){
        if(state.busy||state.auto||!state.modes.ante?.enabled)return;
        ante=!ante;refreshBet();audio.play('click');
      },art,config,modes:state.modes,report:BUILD.report,balance:state.balance,bet,
      adjust(step){
        state.betIndex=Math.max(0,Math.min(state.levels.length-1,state.betIndex+step));
        if(step){refreshBet();audio.play('click');}
        return [state.betIndex===0,state.betIndex===state.levels.length-1];
      },choose:confirmAndBuy});
  }
  function openRules() {
    hud.rules(rulesHTML({ S, social: social || !!state.jur.socialCasino, config, report: BUILD.report, bet: bet(), currency: state.currency, art, modes: state.modes }));
  }
  function openMenu() {
    const items = [
      { label: S.info, run: openRules },
      { label: S.settings, run: () => hud.settings({ audio, turboAllowed: !state.jur.disabledTurbo, turbo: state.turbo, reduced: state.reduced, quality, fullscreenAllowed: !state.jur.disabledFullscreen, onChange: onSetting }) },
    ];
    if (state.kind === 'practice' && !ante) {
      items.push({label:'Multiplier demo',run:()=>demoTour('9')});
      items.push({ label: 'Feature tour (demo rounds)', run: () => demoTour('tour') });
      items.push({ label: 'Reset practice balance', run: () => { if (state.busy) return; state.balance = platform.reset(); state.startBalance = state.balance; hud.setBalance(state.balance); } });
    }
    hud.menu(items);
  }
  function onSetting(k, v) {
    if (k === 'music' || k === 'sfx') audio.setVolume(k, v);
    else if (k === 'mute') { audio.setMuted(v); hud.setMuted(v); }
    else if (k === 'turbo') { state.turbo = v; applySpeed(); hud.setTurbo(v); savePrefs(); }
    else if (k === 'reduced') { state.reduced = v;document.body.classList.toggle("low-motion",v);savePrefs(); }
    else if (k === 'quality') { const u = new URL(location.href); u.searchParams.set('quality', v); location.replace(u); }
    else if (k === 'fullscreen') document.documentElement.requestFullscreen?.().catch(() => {});
  }
  addEventListener('keydown', e => {
    if (e.code !== 'Space' || e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
    if (hud.modalOpen() || document.activeElement?.tagName === 'INPUT') return;
    e.preventDefault();
    if (state.jur.disabledSpacebar) return;
    if (!loader.hidden) return;
    if (state.kind === 'replay') { if (state.busy) trySkip(); return; }
    onControl('bSpin');
  });

  /* ---------------- practice demo tour ---------------- */
  async function demoTour(step) {
    if (state.busy || state.kind !== 'practice') return;
    const ev = BUILD.offline.lookup;
    const steps = [['base', ev.base.examples.loss, 'Losing spin'], ['base', ev.base.examples.win, 'First win'], ['base', ev.base.examples.cascade, 'Cascade with ornament multiplier'],
      ['base', ev.base.examples.feature, 'Four sleighs: free spins'], ['base', ev.base.examples.retrigger, 'Free spins with a retrigger'],
      ['bonus', ev.bonus.examples.feature, 'Winter Sleigh feature'], ['aurora', ev.aurora.examples.feature, 'Aurora Sleigh feature'], ['base', ev.base.examples.cap, 'Maximum win (5,000×)']];
    // A presentation-only shortcut for the local edition. This is an existing published book.
    steps.push(['base',83,'Multiple ornaments']);
    const only = step||launch.get('demo');
    const list = only && only !== 'tour' ? steps.filter((_, i) => String(i + 1) === only) : steps.slice(0,8);
    lockUI(true); state.demo = true;
    for (const [mode, id, label] of list) {
      hud.setPracticeFlag(`${S.demoRound} · ${label} (${mode} #${id})`);
      await seq.play(platform.demoRound(mode, id, bet()));
      await clock.wait(.8);
    }
    state.demo = false; hud.setPracticeFlag(''); lockUI(false);
  }

  /* ---------------- entry: replay / resume / idle ---------------- */
  if (state.kind === 'replay') {
    const rp = init.replay; state.currency = init.currency; hud.setCurrency(state.currency);
    if(rp.modeKey==='ante')hud.setAnte(true);
    hud.setBet(rp.modeKey==='ante'?rp.amount*rp.cost:rp.amount); hud.setBalance(null);
    const modeLabel = rp.modeKey==='ante' ? '5× Bonus Chance' : names[rp.modeKey] || 'Base game';
    const rows = () => [[S.replayMode, `${modeLabel} (${rp.modeName})`], [S.replayBet, format(rp.amount, state.currency)], [S.replayMult, rp.cost + '×'], [S.replayCost, format(Math.round(rp.amount * rp.cost), state.currency)], [S.replayPayout, rp.payoutMultiplier + '×'], [S.replayWin, format(Math.round(rp.payoutMultiplier * rp.amount), state.currency)]];
    const playReplay = async (again) => {
      hud.replayPanel({ rows: rows(), again, onPlay: async () => {
        audio.unlock(); audio.music('music_base'); lockUI(true);
        await seq.play({ amount: rp.amount, mode: rp.modeKey, events: rp.events, active: false });
        lockUI(false); playReplay(true);
      } });
    };
    playReplay(false);
    return;
  }
  if (init.activeRound) {
    if(init.activeRound.mode==='ante'){
      hud.setAnte(true);hud.setBet(init.activeRound.amount*config.modes.ante[0]);
    }
    hud.toast('Resuming your unfinished round…');
    lockUI(true);
    try { await runRound(init.activeRound, { resume: true }); } catch(e){stopForRecovery(e);return;}
    refreshBet();lockUI(false);
  }
  if (state.kind === 'practice' && launch.get('demo')) demoTour();
}

function closest(levels, v) { let best = levels[0]; for (const l of levels) if (Math.abs(l - v) < Math.abs(best - v)) best = l; return best; }
function errorText(e) {
  const code = e instanceof PlatformError ? e.code : 'ERR_GEN';
  return S.err[code] || (code === 'ROUND' ? S.err.ERR_GEN : S.err.ERR_GEN);
}
function attractBoard() {
  // A fixed, non-winning showcase arrangement for the idle screen (display only).
  return [[0, 5, 1, 7, 2], [3, 8, 4, 1006, 6], [2, 1, 9, 0, 5], [6, 4, 3, 8, 1], [7, 0, 1003, 2, 4], [1, 6, 5, 3, 8]];
}

boot().catch(e => { console.error(e); const l = document.querySelector('#loader'); if(l) l.hidden=true; $('#hud').inert=false; window.__fatal='BOOT'; const h = document.querySelector('#hud'); if (h) h.insertAdjacentHTML('beforeend', `<div class="overlay" style="display:flex"><div class="modal fatal"><h2>Something went wrong</h2><p>The game could not start on this device.</p></div></div>`); });
