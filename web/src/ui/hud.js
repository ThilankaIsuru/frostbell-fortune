import {names} from '../core/features.js';
// DOM heads-up display: control bar, feature cards, tumble banner, floating win labels, free-spin
// panel, modals (rules/paytable, settings, autoplay, feature confirmation), replay panel, toasts.
import { ICON } from './icons.js';
import { format } from '../core/money.js';
import { clock, Ease } from '../core/anim.js';

const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createHUD(root, S, opts) {
  const { currency, onClick } = opts;
  let cur = currency;
  const fmt = (a, mode = 'win') => format(a, cur, mode);
  root.innerHTML = `
  <div class="hud-top" id="hudTop"><div class="jur" id="jur"></div><div class="practice-flag" id="practiceFlag" hidden></div></div>
  <div class="banner" id="banner"><div class="banner-inner"><span class="b-label" id="bLabel"></span><span class="b-value" id="bValue"></span></div></div>
  <div class="labels" id="labels"></div>
  <aside class="feature-cards" id="cards"></aside>
  <aside class="fs-panel" id="fsPanel" hidden>
    <div class="fs-box"><div class="fs-cap">${esc(S.freeSpinsLeft)}</div><div class="fs-big" id="fsLeft">0</div></div>
    <div class="fs-box"><div class="fs-cap">${esc(S.totalWin)}</div><div class="fs-val" id="fsTotal">0</div></div>
    <div class="fs-box fs-meter-cap"><div class="fs-cap">${esc(S.multiplier)}</div></div>
  </aside>
  <div class="bar" id="bar">
    <div class="bar-left">
      <button class="ico" id="bMenu" aria-label="${esc(S.menu)}">${ICON.menu}</button>
      <button class="ico" id="bSound" aria-label="${esc(S.sound)}">${ICON.sound}</button>
      <button class="ico" id="bInfo" aria-label="${esc(S.info)}">${ICON.info}</button>
      <button class="buy-mini" id="bBuyMini" aria-label="${esc(S.buyFeature)}"><img alt=""><span>${esc(S.buy)}<br>BONUS</span></button>
      <div class="stat" id="balBox"><label>${esc(S.balance)}</label><b id="bal">—</b></div>
    </div>
    <div class="bar-mid"><div class="stat win" id="winBox"><label>${esc(S.win)}</label><b id="win"></b></div></div>
    <div class="bar-right">
      <div class="stat bet"><label>${esc(S.bet)}</label><div class="bet-row"><button class="ico sm" id="bMinus" aria-label="−">${ICON.minus}</button><b id="bet">—</b><button class="ico sm" id="bPlus" aria-label="+">${ICON.plus}</button></div></div>
      <button class="ico tog" id="bTurbo" aria-label="${esc(S.turbo)}" aria-pressed="false">${ICON.turbo}</button>
      <button class="spin" id="bSpin" aria-label="${esc(S.spin)}"><span class="spin-ring"></span><span class="spin-ico" id="spinIco">${ICON.spin}</span><span class="auto-count" id="autoCount"></span></button>
      <button class="ico tog" id="bAuto" aria-label="${esc(S.auto)}">${ICON.auto}</button>
    </div>
  </div>
  <div class="overlay" id="overlay" hidden></div>
  <div class="center-msg" id="centerMsg" hidden></div>
  <div class="toast" id="toast" hidden></div>`;

  const ids = ['bMenu', 'bSound', 'bInfo', 'bBuyMini', 'bMinus', 'bPlus', 'bTurbo', 'bSpin', 'bAuto'];
  const B = Object.fromEntries(ids.map(i => [i, $('#' + i, root)]));
  for (const [k, b] of Object.entries(B)) b.addEventListener('click', e => { e.preventDefault(); onClick(k, e); });
  // no double-tap zoom / ghost clicks on mobile controls
  root.addEventListener('dblclick', e => e.preventDefault());

  /* ---------- values ---------- */
  let winShown = 0, winTween = null;
  const api = {
    root, B,
    setCurrency(c) { cur = c; },
    setBalance(a) { $('#bal', root).textContent = a == null ? '—' : fmt(a, 'balance'); $('#balBox', root).hidden = a == null; },
    setBet(a) { $('#bet', root).textContent = fmt(a); },
    /** WIN field; counts up from the current value so multi-step outcomes increment visibly. */
    setWin(a, { count = true, dur = .45 } = {}) {
      const w = $('#win', root), box = $('#winBox', root);
      if (!a) { winShown = 0; w.textContent = ''; box.classList.remove('has'); return Promise.resolve(); }
      box.classList.add('has');
      const from = winShown; winShown = a;
      if (!count || from === a) { w.textContent = fmt(a); return Promise.resolve(); }
      return clock.tween({ duration: dur, ease: Ease.outCubic, update: e => { w.textContent = fmt(Math.round(from + (a - from) * e), 'count'); }, complete: () => { w.textContent = fmt(a); } });
    },
    pulseWin() { const b = $('#winBox', root); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); },
    setSpin(state) {   // 'idle' | 'busy' | 'auto' | 'disabled'
      B.bSpin.dataset.state = state; $('#spinIco', root).innerHTML = state === 'auto' ? ICON.stop : ICON.spin;
      B.bSpin.setAttribute('aria-label', state === 'auto' ? S.stop : S.spin);
    },
    setAutoCount(n) { $('#autoCount', root).textContent = n == null ? '' : (n === Infinity ? '∞' : String(n)); B.bSpin.classList.toggle('auto-on', n != null); },
    setTurbo(on) { B.bTurbo.classList.toggle('on', on); B.bTurbo.setAttribute('aria-pressed', String(on)); },
    setMuted(m) { B.bSound.innerHTML = m ? ICON.mute : ICON.sound; B.bSound.classList.toggle('off', m); },
    lockBet(locked) { [B.bMinus, B.bPlus].forEach(b => (b.disabled = locked)); },
    setBetBounds(atMin, atMax) { B.bMinus.classList.toggle('dim', atMin); B.bPlus.classList.toggle('dim', atMax); },
    hide(name, hidden) { const m = { turbo: B.bTurbo, auto: B.bAuto, buy: B.bBuyMini, cards: $('#cards', root), sound: B.bSound }[name]; if (m) m.classList.toggle('gone', hidden); },
  };

  /* ---------- banner ---------- */
  const bL = $('#bLabel', root), bV = $('#bValue', root), banner = $('#banner', root);
  let bannerValue = 0;
  api.banner = {
    idle() {
      banner.className = 'banner idle'; bL.textContent = ''; bV.textContent = '';
    },
    tumble(a, { count = true } = {}) {
      banner.className = 'banner tumble'; bL.textContent = S.tumbleWin;
      const from = bannerValue; bannerValue = a;
      if (!count) { bV.textContent = fmt(a); return; }
      clock.tween({ duration: .4, ease: Ease.outCubic, update: e => { bV.textContent = fmt(Math.round(from + (a - from) * e), 'count'); }, complete: () => { bV.textContent = fmt(a); } });
    },
    formula(label, value) { banner.className = 'banner formula'; bL.innerHTML = label; bV.textContent = value || ''; banner.classList.remove('pop'); void banner.offsetWidth; banner.classList.add('pop'); },
    message(text, cls = '') { banner.className = 'banner msg ' + cls; bL.textContent = text; bV.textContent = ''; },
    reset() { bannerValue = 0; },
    get value() { return bannerValue; },
  };

  /* ---------- floating labels ---------- */
  api.floatLabel = (px, text, cls = '', hold = .9) => {
    const n = el('div', 'flabel ' + cls); n.textContent = text; n.style.left = px.x + 'px'; n.style.top = px.y + 'px';
    $('#labels', root).append(n);
    return clock.tween({ duration: hold, ease: Ease.linear, update: (e, k) => {
      const up = Ease.outCubic(Math.min(1, k * 2.5)); n.style.transform = `translate(-50%,-50%) translateY(${-up * 26}px) scale(${.6 + Ease.outBack(Math.min(1, k * 3)) * .4})`;
      n.style.opacity = k > .78 ? String(1 - (k - .78) / .22) : '1';
    }, complete: () => n.remove() });
  };

  // Follow the live layout so rotating a device mid-flight still lands on the meter.
  api.collect=(source,dest,value,duration)=>{
    const token=el('div','flabel comet');token.textContent='×'+value;
    const tail=Array.from({length:10},()=>el('i','spark'));
    $('#labels',root).append(...tail,token);
    return clock.tween({duration,ease:Ease.linear,update:k=>{
      const a=source(), b=dest(), arc=Math.min(82,innerHeight*.09);
      const place=(n,t,s)=>{
        const u=Ease.inOutQuad(Math.min(1,Math.max(0,(t-.38)/.62))), bend=Math.sin(u*Math.PI);
        const x=a.x+(b.x-a.x)*u+(a.x<innerWidth*.5?-1:1)*arc*.65*bend;
        const y=a.y+(b.y-a.y)*u-arc*bend*.7;
        n.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) scale('+s+')';
      };
      place(token,k,.42+.74*Ease.outBack(Math.min(1,k*3.5))-.72*Math.pow(k,6));
      token.style.opacity=String(Math.min(1,k*8,(1-k)*9));
      tail.forEach((n,i)=>place(n,k-.017*(i+1),(1-i*.085)*Math.sin(k*Math.PI)));
    },complete:()=>{token.remove();tail.forEach(n=>n.remove());}});
  };
  api.product=(raw,mult,result,still,quick)=>{
    const n=el('div','flabel product');
    const caption=el('span','basis'),value=el('strong','factor');
    caption.textContent=raw;value.textContent='×'+mult;n.append(caption,value);
    $('#labels',root).append(n);
    const fit=()=>{
      const size=parseFloat(getComputedStyle(root).getPropertyValue('--bh'))||300;
      for(const child of [caption,value]){
        child.style.fontSize='';
        if(child.offsetWidth>size*.332)child.style.fontSize=(parseFloat(getComputedStyle(child).fontSize)*size*.332/child.offsetWidth)+'px';
      }
    };fit();
    addEventListener('resize',fit);
    let paid=false;
    return clock.tween({duration:quick?.95:1.46,ease:Ease.linear,update:k=>{
      if(!paid&&k>=.46){
        paid=true;caption.textContent=raw+' × '+mult;value.textContent=result;n.classList.add('paid');fit();
      }
      const phase=paid?(k-.46)/.54:k/.46;
      const s=still?1:.64+.36*Ease.outBack(Math.min(1,phase*2.7));
      n.style.transform='translate(-50%,-50%) scale('+s+')';
      n.style.opacity=String(Math.min(1,(1-k)*7));
    },complete:()=>{removeEventListener('resize',fit);n.remove();}});
  };

  /* ---------- free-spin panel ---------- */
  api.fs = {
    show() { $('#fsPanel', root).hidden = false; $('#cards', root).classList.add('away'); root.classList.add('in-fs'); },
    update({ left, total }) {
      if (left != null) { const n = $('#fsLeft', root); if (n.textContent !== String(left)) { n.textContent = String(left); n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); } }
      if (total != null) $('#fsTotal', root).textContent = fmt(total);
    },
    hide() { $('#fsPanel', root).hidden = true; $('#cards', root).classList.remove('away'); root.classList.remove('in-fs'); },
  };

  /* ---------- feature cards ---------- */

  api.shopIcon=img=>{const icon=B.bBuyMini.querySelector('img');if(!icon.hasAttribute('src'))icon.src=img};
  api.setCardsEnabled=on=>{B.bBuyMini.disabled=!on};
  api.setAnte=on=>{
    B.bBuyMini.classList.toggle('boosted',on);
    B.bBuyMini.setAttribute('aria-label',on?'5× Chance on · Bonus Modes':S.buyFeature);
    B.bBuyMini.querySelector('span').innerHTML=on?'5×<br>ON':esc(S.buy)+'<br>BONUS';
    $('.stat.bet label',root).textContent=on?'5× · PER SPIN':S.bet;
  };
  api.shop=({isAnte,toggle,art,config,modes,report,balance,bet,adjust,choose})=>{
    overlay.dataset.dismiss='yes';
    const keys=Object.keys(names).filter(k=>modes[k]?.enabled);
    const m=modal('shop',`<h2 id="shopTitle">Bonus Modes</h2>
      <div class="shop-body" tabindex="0" role="region" aria-labelledby="shopTitle">
      ${modes.ante?.enabled?`<section class="ante-strip"><img src="${art.bonus}" alt="">
        <div><h3>5× Bonus Chance</h3>
        <p>Free spins about 1 in 231 times, up from 1 in 1,154. No guarantee.</p>
        <small>2× BASE ${esc(S.bet)} PER SPIN · 96.20% RTP</small></div>
        <button id="anteSwitch" type="button"></button></section>
        <div class="ante-note">Manual spins only. Resets on feature entry, exceeding the limit or reloading. Turn off here anytime.</div>`:''}
      <div class="shelf">${keys.map(k=>{
        const [cost,spins,start]=config.modes[k],sd=report[k].sd;
        return `<article class="offer ${k}">
          <div class="showpiece"><img src="${art[k]}" alt=""></div>
          <h3>${names[k]}</h3><div class="risk"><i style="--level:${Math.min(100,sd*50)}%"></i>Volatility ${sd.toFixed(2)}×</div>
          <strong>${spins} free spins</strong>
          <p>${start?'Start at ×'+start+'.':'Start with an empty meter.'} ${k==='flurry'?'Collect ornaments on wins.':k==='comet'?'Ornaments on wins raise the meter.':k==='bonus'?'3 sleighs add 5 spins.':'Keep the meter on retriggers.'}</p>
          <small>${cost}× ${esc(S.bet)} · ${report[k].exactRTPPercent.toFixed(2)}% RTP</small>
          <button data-mode="${k}"></button>
        </article>`}).join('')}</div>
      </div>
      <div class="shop-foot"><div>${esc(S.balance)}<b>${esc(fmt(balance,'balance'))}</b></div>
      <button class="ico" aria-label="Decrease" data-step="-1">${ICON.minus}</button>
      <div>BASE ${esc(S.bet)}<b id="shopBet"></b></div>
      <button class="ico" aria-label="Increase" data-step="1">${ICON.plus}</button></div>`);
    const steps=m.querySelectorAll('[data-step]');
    const update=step=>{
      const limits=adjust(step);steps.forEach((b,i)=>b.disabled=limits[i]);
      m.querySelector('#shopBet').textContent=fmt(bet());
      const sw=m.querySelector('#anteSwitch');
      if(sw){
        const on=isAnte(),over=bet()>modes.ante.maxBet,price=bet()*modes.ante.cost;
        sw.setAttribute('aria-pressed',String(on));
        sw.disabled=!on&&(over||price>balance);
        sw.textContent=(on?'Turn off':over?'Limit':price>balance?'Low balance':'Activate')+' · '+fmt(price);
        sw.onclick=()=>{toggle();api.closeModal()};
      }
      m.querySelectorAll('[data-mode]').forEach(b=>{
        const mode=modes[b.dataset.mode],cost=bet()*mode.cost;
        b.disabled=bet()>mode.maxBet||cost>balance;
        b.textContent=(bet()>mode.maxBet?'Limit · ':S.buy+' ')+fmt(cost);
        b.title=cost>balance?S.insufficientBuy:'';
      });
    };
    steps.forEach(b=>b.onclick=()=>update(Number(b.dataset.step)));
    m.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{api.closeModal();choose(b.dataset.mode)});
    update(0);
  };

  /* ---------- overlay / modals ---------- */
  const overlay = $('#overlay', root);
  function modal(cls, html, { closable = true } = {}) {
    B.bSpin.closest('.bar').inert=true; overlay.hidden = false; overlay.innerHTML = '';
    const m = el('div', 'modal ' + cls, html); overlay.append(m);
    if (closable) { const x = el('button', 'ico close', ICON.close); x.setAttribute('aria-label', 'Close'); x.addEventListener('click', () => api.closeModal()); m.prepend(x); }
    requestAnimationFrame(() => overlay.classList.add('on'));
    return m;
  }
  api.closeModal = () => { B.bSpin.closest('.bar').inert=false; overlay.classList.remove('on'); overlay.hidden = true; overlay.innerHTML = ''; api.onModalClose && api.onModalClose(); };
  api.modalOpen = () => !overlay.hidden;
  overlay.addEventListener('click', e => { if (e.target === overlay && overlay.dataset.dismiss !== 'no') api.closeModal(); });

  api.confirmBuy = ({ key, name, desc, cost, art }) => new Promise(res => {
    overlay.dataset.dismiss = 'yes';
    const m = modal('buy-confirm ' + key, `<img class="bc-art" alt="" src="${art}"><h2>${esc(name)}</h2><p class="bc-desc">${esc(desc)}</p>
      <div class="bc-cost"><small>${esc(S.cost)}</small><b>${esc(cost)}</b></div><p class="fine">${esc(S.buyNote)}</p>
      <div class="row"><button class="btn ghost" data-a="0">${esc(S.cancel)}</button><button class="btn gold" data-a="1">${esc(S.confirmBuy)}</button></div>`);
    let done = false; const finish = v => { if (done) return; done = true; api.onModalClose = null; api.closeModal(); res(v); };
    m.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => finish(b.dataset.a === '1')));
    api.onModalClose = () => finish(false);
  });

  api.autoplay = ({ jurisdiction }) => new Promise(res => {
    const counts = [10, 25, 50, 100, 500];
    const m = modal('autoplay', `<h2>${esc(S.autoTitle)}</h2><div class="field"><label>${esc(S.autoRounds)}</label><div class="seg" id="aCount">${counts.map((c, i) => `<button data-v="${c}" class="${i === 1 ? 'on' : ''}">${c}</button>`).join('')}</div></div>
      <label class="check"><input type="checkbox" id="aFeat" checked> ${esc(S.autoStopFeature)}</label>
      <div class="field"><label>${esc(S.autoStopWin)}</label><div class="seg" id="aWin">${['off', 50, 100, 500].map((v, i) => `<button data-v="${v}" class="${i === 0 ? 'on' : ''}">${v === 'off' ? esc(S.none) : v + '×'}</button>`).join('')}</div></div>
      <div class="field"><label>${esc(S.autoStopLoss)}</label><div class="seg" id="aLoss">${['off', 50, 100, 250].map((v, i) => `<button data-v="${v}" class="${i === 0 ? 'on' : ''}">${v === 'off' ? esc(S.none) : v + '×'}</button>`).join('')}</div></div>
      <div class="row"><button class="btn gold wide" id="aGo">${esc(S.autoStart)}</button></div>`);
    m.querySelectorAll('.seg').forEach(seg => seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }));
    let done = false;
    api.onModalClose = () => { if (!done) { done = true; res(null); } };
    m.querySelector('#aGo').addEventListener('click', () => {
      const v = id => m.querySelector(`#${id} .on`).dataset.v; done = true; api.onModalClose = null; api.closeModal();
      res({ rounds: Number(v('aCount')), stopOnFeature: m.querySelector('#aFeat').checked, stopWin: v('aWin') === 'off' ? null : Number(v('aWin')), stopLoss: v('aLoss') === 'off' ? null : Number(v('aLoss')) });
    });
  });

  api.settings = ({ audio, turboAllowed, turbo, reduced, quality, fullscreenAllowed, onChange }) => {
    const m = modal('settings', `<h2>${esc(S.settings)}</h2>
      <div class="field"><label>Music</label><input type="range" id="sMus" min="0" max="1" step=".05" value="${audio.settings.music}"></div>
      <div class="field"><label>Sound effects</label><input type="range" id="sSfx" min="0" max="1" step=".05" value="${audio.settings.sfx}"></div>
      <label class="check"><input type="checkbox" id="sMute" ${audio.settings.muted ? 'checked' : ''}> Mute all sound</label>
      ${turboAllowed ? `<label class="check"><input type="checkbox" id="sTurbo" ${turbo ? 'checked' : ''}> Turbo play</label>` : ''}
      <label class="check"><input type="checkbox" id="sReduced" ${reduced ? 'checked' : ''}> Reduced motion</label>
      <label class="check"><input type="checkbox" id="sQuality" ${quality === 'low' ? 'checked' : ''}> Battery saver graphics (reloads)</label>
      ${fullscreenAllowed && document.fullscreenEnabled ? `<div class="row"><button class="btn ghost" id="sFull">${ICON.fullscreen} Fullscreen</button></div>` : ''}`);
    m.querySelector('#sMus').addEventListener('input', e => onChange('music', Number(e.target.value)));
    m.querySelector('#sSfx').addEventListener('input', e => onChange('sfx', Number(e.target.value)));
    m.querySelector('#sMute').addEventListener('change', e => onChange('mute', e.target.checked));
    m.querySelector('#sTurbo')?.addEventListener('change', e => onChange('turbo', e.target.checked));
    m.querySelector('#sReduced').addEventListener('change', e => onChange('reduced', e.target.checked));
    m.querySelector('#sQuality').addEventListener('change', e => onChange('quality', e.target.checked ? 'low' : 'high'));
    m.querySelector('#sFull')?.addEventListener('click', () => onChange('fullscreen'));
  };

  api.menu = (items) => {
    const m = modal('menu', `<h2>${esc(S.menu)}</h2><div class="menu-list">${items.map((it, i) => `<button class="btn ghost wide" data-i="${i}">${esc(it.label)}</button>`).join('')}</div>`);
    m.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => { api.closeModal(); items[Number(b.dataset.i)].run(); }));
  };

  api.rules = (html) => {
    const m = modal('rules', `<div class="rules-scroll">${html}</div>`);
    m.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
      m.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
      m.querySelector('#' + b.dataset.t).scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
  };

  /* ---------- feature intro / outro / big win amount (3D titles are drawn by the stage) ---------- */
  const center = $('#centerMsg', root);
  api.center = {
    show(html, cls = '') { center.className = 'center-msg ' + cls; center.innerHTML = html; center.hidden = false; requestAnimationFrame(() => center.classList.add('on')); },
    setAmount(text) { const n = center.querySelector('.cm-amount'); if (n) n.textContent = text; },
    hide() { center.classList.remove('on'); center.hidden = true; center.innerHTML = ''; },
    waitTap(autoAfter) {
      return new Promise(res => {
        let done = false; const go = () => { if (done) return; done = true; center.removeEventListener('pointerdown', go); removeEventListener('keydown', key); res(); };
        const key = e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); go(); } };
        center.addEventListener('pointerdown', go); addEventListener('keydown', key);
        if (autoAfter) setTimeout(go, autoAfter * 1000);
      });
    },
  };

  /* ---------- replay ---------- */
  api.replayPanel = ({ rows, onPlay, again }) => {
    overlay.dataset.dismiss = 'no';
    const m = modal('replay', `<h2>${esc(S.replayTitle)}</h2><dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <div class="row"><button class="btn gold wide" id="rPlay">${ICON.play} ${esc(again ? S.replayAgain : S.replayPlay)}</button></div>`, { closable: false });
    m.querySelector('#rPlay').addEventListener('click', () => { overlay.dataset.dismiss = 'yes'; api.closeModal(); onPlay(); });
  };

  /* ---------- toasts, errors, misc ---------- */
  let toastT = null;
  api.toast = (msg, kind = '') => { const t = $('#toast', root); t.className = 'toast ' + kind; t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3600); };
  api.fatal = (msg, { reload = true } = {}) => {
    overlay.dataset.dismiss = 'no';
    const m = modal('fatal', `<h2>${esc(S.errorTitle)}</h2><p>${esc(msg)}</p>${reload ? `<div class="row"><button class="btn gold" id="fReload">${esc(S.reload)}</button></div>` : ''}`, { closable: false });
    m.querySelector('#fReload')?.addEventListener('click', () => location.reload());
  };
  api.setJurisdiction = (text) => { const j = $('#jur', root); j.textContent = text; j.hidden = !text; };
  api.setPracticeFlag = (text) => { const p = $('#practiceFlag', root); p.textContent = text || ''; p.hidden = !text; };
  api.layout = (L) => {
    const s = root.style; s.setProperty('--bx', L.board.x + 'px'); s.setProperty('--by', L.board.y + 'px'); s.setProperty('--bw', L.board.w + 'px'); s.setProperty('--bh', L.board.h + 'px'); s.setProperty('--barH', L.barH + 'px');
    root.dataset.layout = L.kind; root.classList.toggle('short', !!L.short);
  };
  return api;
}
export { esc };
