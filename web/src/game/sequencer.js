import {names} from '../core/features.js';
// Plays one round's events. It is a pure presenter: every amount shown is read from the events
// (which come from the RGS book) and converted with exact integer maths for the round's bet.
import {ice} from '../scene/ice.js';
import { clock, Ease } from '../core/anim.js';
import { format, payoutOf } from '../core/money.js';


export function createSequencer(ctx) {
  const { stage, hud, audio, S } = ctx;
  const board = stage.board;
  const show=ice(stage,()=>ctx.reducedMotion()||silent);

  let hurry = false;
  let silent = false;
  const sfx = (n, o) => { if (!silent) audio.play(n, o); };

  /** Readable hold: in turbo we still leave wins on screen long enough to read (Engine fastplay rule). */
  const hold = (sec, min = .32) => clock.wait(clock.speed >= 20 ? sec : Math.max(sec, min * clock.speed));
  const px = v => stage.worldToPx(v);

  async function spinBoard(b, free, sleighNeed, manual) {
    if (!manual || free) sfx('spin', {gain: .78});
    stage.watch(-.9); stage.act('wind');
    if (board.grid().flat().some(Boolean)) await board.spinOut();
    if (ctx.reducedMotion()) { board.set(b); sfx('land0'); await clock.wait(.25); return; }
    let sleighs = 0;
    const anticipate = (c, bd) => {
      if (hurry || c === 0) return 0;
      sleighs = bd.slice(0, c).flat().filter(s => s === 9).length;
      const hold = sleighs >= sleighNeed - 1 && sleighs < 99 ? .55 + .15 * (sleighs - sleighNeed + 1) : 0;
      if (hold) stage.anticipate(true);
      return hold;
    };
    await board.dropIn(b, {
      anticipate,
      onLand: (c, col) => {
        sfx('land' + (c % 3), { gain: .8 });
        if (col.includes(9)) sfx('land_sleigh', { gain: .8 });
        if (col.some(s => s >= 1000)) sfx('land_ornament', { gain: .8 });
      },
    });
    stage.anticipate(false);
  }

  async function showWin(e, A, state, tumbleIndex) {
    const gone = new Set(e.clusters.map(c => c[0]));
    sfx('win' + Math.min(5, tumbleIndex - 1));
    const winning=board.cellsWith(s=>gone.has(s));
    const span=hurry?.38:.91;
    const cellsP=board.highlight(gone,span);
    show.winners(winning,span+.2);stage.charge(.48);

    // amount at each cluster's centre (like reading a scatter win in the references)
    for (const [j,[s,n,pay]] of e.clusters.entries()) {
      const cells = board.cellsWith(c => c === s);
      const amt = payoutOf(Math.round(pay * 100), A);
      const at=px(board.centroid(cells));
      if(e.clusters.length>1)at.y=stage.layout.board.y+stage.layout.board.h*(.5+.16*(j-(e.clusters.length-1)/2));
      hud.floatLabel(at,format(amt,ctx.currency()),'cluster',hurry?.56:.96);
    }
    state.spinRaw += payoutOf(Math.round(e.amount * 100), A);
    hud.banner.tumble(state.spinRaw);
    hud.setWin(state.roundTotal + state.spinRaw);
    stage.ringBell(tumbleIndex>1?1.07:.32);
    await cellsP;
    await hold(.15);
    sfx('burst');show.fracture(winning);
    await board.burst(gone);
    return gone;
  }

  async function applyMultiplier(e, A, state, free) {
    const ornaments = board.cellsWith(c => c >= 1000);
    const rawApi = payoutOf(Math.round(e.raw * 100), A), amountApi = payoutOf(Math.round(e.amount * 100), A);
    if (e.multiplier > 1) {
      // The authoritative multiplier already includes any balance carried by the meter.
      let bank=e.multiplier-ornaments.reduce((n,{cell})=>n+cell.code-1000,0);
      const dest=()=>{
        if(free)return px(stage.meterWorld());
        const b=document.getElementById('banner').getBoundingClientRect();
        if(b.width)return {x:b.x+b.width/2,y:b.y+b.height/2};
        const w=document.getElementById('win').getBoundingClientRect();
        return {x:w.x+w.width/2,y:w.y+w.height/2};
      };
      for(const [i,{c,r,cell}] of ornaments.entries()){
        const value=cell.code-1000, dur=hurry?.51:.96;
        const from=()=>px(board.worldOf(c,r));
        const still=ctx.reducedMotion()||silent;
        stage.act('cast');stage.charge(.9);show.summon(from,dur);
        sfx('collect'+Math.min(4,i));
        await Promise.all([
          board.pulse(c,r,{scale:1.68,dur:dur*.74,color:0xffdf63}),
          still?clock.wait(.2):hud.collect(from,dest,value,dur)
        ]);
        bank+=value;
        if(!still){
          const p=dest();
          stage.fx.burst(stage.pxToWorld(p.x,p.y),0xffd672,14,1.35);
        }
        sfx('tick',{rate:1+i*.085,gain:.65});
        hud.banner.formula(format(rawApi,ctx.currency())+' <em>× '+bank+'</em>','');
        if(free)await stage.bumpMeter(bank);
        else await hold(.13,.1);
      }
      if(free&&!ornaments.length)await stage.bumpMeter(e.multiplier);
      sfx('multiply');stage.charge(1.35);stage.ringBell(1.26);show.fireworks();
      hud.banner.formula(`${format(rawApi, ctx.currency())} <em>× ${e.multiplier}</em>`, '');
      await hold(hurry ? .2 : .34, .24);
      hud.banner.formula(S.tumbleWin,format(amountApi,ctx.currency()));
      if(!silent)show.crown(hurry?.95:1.46);
      if(!silent)state.product=hud.product(format(rawApi,ctx.currency()),e.multiplier,format(amountApi,ctx.currency()),ctx.reducedMotion(),hurry);
      hud.pulseWin();
    } else if (ornaments.length === 0 && !free) {
      hud.banner.tumble(amountApi, { count: false });
    }
    state.roundTotal = payoutOf(Math.round(e.fsTotal * 100), A);
    state.spinRaw = 0;
    await Promise.all([state.product,hud.setWin(state.roundTotal,{dur:hurry?.25:.6})]);state.product=null;
    if (free) hud.fs.update({ total: state.roundTotal });
    await hold(.25);
  }

  async function sleighCelebration() {
    const cells = board.cellsWith(c => c === 9);
    show.fireworks();sfx('scatter_win'); stage.ringBell(1.2);
    for (let k = 0; k < 2; k++) { await Promise.all(cells.map(({ c, r }) => board.pulse(c, r, { scale: 1.45, dur: .55, color: 0xff6b6b }))); }
    if(!ctx.reducedMotion())cells.forEach(({ c, r }) => stage.fx.burst(board.worldOf(c, r), 0xffd27a, 30, 3));
  }

  async function freeSpinsIntro({ spins, bought, mode, meterStart }) {
    show.fireworks();stage.charge(1.4);stage.act('big');stage.setFreeSpinsMood(true); audio.music('music_free'); sfx('fs_intro');
    await stage.showTitle('FREE SPINS', { y: 1.2 });
    hud.center.show(`<div class="cm-count">${spins}</div><div class="cm-sub">${bought ? esc(names[mode]) : ''}</div><p class="cm-body">${esc(S.fsIntroBody)}${meterStart ? ' ' + esc('The multiplier starts at ×' + meterStart + '.') : ''}</p><div class="cm-tap">${esc(S.pressStart)}</div>`, 'fs-intro');
    await hud.center.waitTap(ctx.autoContinue() ? 2.6 : 0);
    hud.center.hide(); stage.hideTitle(); sfx('click');
    hud.fs.show(); stage.showMeter(meterStart || 0);
  }

  async function freeSpinsOutro(totalApi, spins) {
    sfx('fs_outro'); audio.duck(true);
    await stage.showTitle('YOU WON', { y: 1.25 });
    hud.center.show(`<div class="cm-amount">${esc(format(0, ctx.currency()))}</div><div class="cm-sub">${esc(S.inSpins(spins))}</div>`, 'fs-outro');
    await countUp(totalApi, 2.2);
    await Promise.race([hud.center.waitTap(ctx.autoContinue() ? 2.2 : 4.5), clock.wait(99)]);
    hud.center.hide(); stage.hideTitle(); audio.duck(false);
    hud.fs.hide(); stage.hideMeter(); stage.setFreeSpinsMood(false); audio.music('music_base');
  }

  function countUp(toApi, dur) {
    let lastTick = 0;
    return clock.tween({ duration: dur, ease: Ease.outCubic, update: (e, k) => {
      hud.center.setAmount(format(Math.round(toApi * e), ctx.currency(), 'count'));
      if (k - lastTick > .06 && k < 1) { lastTick = k; sfx('tick', { gain: .5, rate: 1 + k * .5 }); }
    }, complete: () => { hud.center.setAmount(format(toApi, ctx.currency())); sfx('countup_end'); } });
  }

  async function bigWin(totalApi, costApi, capped) {
    const x = totalApi / costApi;
    const tiers = [15, 40, 100, 400];
    let tier = -1; tiers.forEach((t, i) => { if (x >= t) tier = i; });
    if (!capped && tier < 0) return;
    show.fireworks();audio.duck(true);
    const label = capped ? S.maxWin : S.bigWin[tier];
    sfx(capped ? 'maxwin' : 'bigwin' + Math.min(4, tier + 1)); stage.ringBell(1.5);
    await stage.showTitle(label.toUpperCase(), { y: 1.15, color: capped ? 0xff5a2a : 0xff9a2a });
    hud.center.show(`<div class="cm-amount">${esc(format(0, ctx.currency()))}</div>`, 'bigwin');
    const showerT = ctx.reducedMotion()?null:setInterval(() => stage.fx.shower(stage.bannerWorld(), 7, [0xffd27a, 0xfff0c8, 0x8fd2ff][Math.random() * 3 | 0], 24), 240);
    const dur = ctx.turbo() ? 1.6 + tier * .5 : 2.6 + tier * 1.1;
    let unsubscribe;const skip=new Promise(res=>{unsubscribe=ctx.onSkipOnce(res);});
    // escalate through the tier titles as the counter passes each threshold
    let shownTier = capped ? 99 : 0;
    const counter = clock.tween({ duration: dur, ease: Ease.inOutQuad, update: e => {
      const v = Math.round(totalApi * e); hud.center.setAmount(format(v, ctx.currency(), 'count'));
      if (!capped) { let t = 0; tiers.forEach((th, i) => { if (v / costApi >= th) t = i; }); if (t > shownTier && t <= tier) { shownTier = t; stage.showTitle(S.bigWin[t], { y: 1.15 }); sfx('bigwin' + Math.min(4, t + 1)); } }
    } });
    await Promise.race([counter, skip]); unsubscribe();clock.skip();
    hud.center.setAmount(format(totalApi, ctx.currency())); sfx('countup_end'); stage.pulseTitle();
    await Promise.race([hud.center.waitTap(ctx.autoContinue() ? 1.8 : 3.5), clock.wait(99)]);
    clearInterval(showerT); hud.center.hide(); stage.hideTitle(); audio.duck(false);
  }

  /**
   * Plays a complete round. `fromSpin` (resume) fast-forwards silently to that free spin.
   * Returns the final round win in API units (from the finalWin event).
   */
  async function play(round, { fromSpin = 0, manual = false } = {}) {
    const A = round.amount, events = round.events, mode = round.mode;
    const costApi = A * (ctx.config.modes[mode] ? ctx.config.modes[mode][0] : 1);
    const state = { roundTotal: 0, spinRaw: 0 }; let free = false, freeSpins = 0, tumble = 0;
    board.playing(true); hurry = false; hud.setWin(0); hud.banner.reset();
    const meterStart = ctx.config.modes[mode] ? ctx.config.modes[mode][2] : 0;
    let fast = fromSpin > 0;            // resume: instant until the recorded spin
    const prevSpeed = clock.speed;
    if (fast) { clock.setSpeed(40); silent = true; }
    for (const e of events) {
      if (fast && e.type === 'spinStart' && e.mode === 'free' && e.spin >= fromSpin) { fast = false; silent = false; clock.setSpeed(prevSpeed); }
      switch (e.type) {
        case 'freeSpinTrigger':
          if (!e.bought) {
            await sleighCelebration();
            if (e.scatterPay > 0) { state.roundTotal += payoutOf(Math.round(e.scatterPay * 100), A); hud.floatLabel(px(stage.bannerWorld()), '+' + format(payoutOf(Math.round(e.scatterPay * 100), A), ctx.currency()), 'scatter', 1.2); await hud.setWin(state.roundTotal); }
          }
          free = true; freeSpins = e.spins;
          if (fast) { stage.setFreeSpinsMood(true); hud.fs.show(); stage.showMeter(meterStart); audio.music('music_free'); }
          else await freeSpinsIntro({ spins: e.spins, bought: e.bought, mode, meterStart });
          hud.fs.update({ left: e.spins, total: state.roundTotal });
          break;
        case 'spinStart':
          tumble = 0; state.spinRaw = 0; hud.banner.reset();
          if (e.mode === 'free') { hud.fs.update({ left: e.left }); ctx.progress('fs' + e.spin); hud.banner.message(`${S.freeSpins} ${e.spin}`); }
          else hud.banner.idle();
          break;
        case 'reveal':
          await spinBoard(e.board, free, free ? 3 : 4, manual);
          break;
        case 'win':
          tumble++; await showWin(e, A, state, tumble);
          break;
        case 'tumble':
          await board.collapse(e.new.map(c => c.slice()));
          break;
        case 'spinWin':
          await applyMultiplier(e, A, state, free);
          break;
        case 'freeSpinRetrigger': {
          const cells = board.cellsWith(c => c === 9); sfx('retrigger'); stage.ringBell(.8);
          await Promise.all(cells.map(({ c, r }) => board.pulse(c, r, { scale: 1.4, dur: .55, color: 0xff6b6b })));
          freeSpins += e.added; hud.banner.message(S.extra, 'retrigger'); hud.floatLabel(px(stage.bannerWorld()), S.extra, 'retrigger', 1.4);
          await hold(.8, .6);
          break;
        }
        case 'finalWin': {
          if (fast) { fast = false; silent = false; clock.setSpeed(prevSpeed); }
          const total = payoutOf(Math.round(e.amount * 100), A);
          state.roundTotal = total;
          if (free) await freeSpinsOutro(total, freeSpins);
          await hud.setWin(total, { count: false });
          if (total > 0) await bigWin(total, costApi, e.capped);
          if (e.capped) hud.banner.message(S.maxWin + ' ' + format(total, ctx.currency()), 'max');
          else if (total > 0) hud.banner.formula(S.win, format(total, ctx.currency()));
          else hud.banner.idle();
          stage.watch(0);board.playing(false);return total;
        }
      }
    }
    throw Error('round ended without finalWin');
  }
  return {
    play,
    hurry() { hurry = true; clock.skip(); },
    get hurrying() { return hurry; },
  };
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
