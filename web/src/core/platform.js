// Platform layer. Three backends share one interface:
//   live     — Stake Engine RGS (sessionID + rgs_url): authenticate / play / end-round / event / balance
//   replay   — replay=true: GET /bet/replay/{game}/{version}/{mode}/{event}, no session, no wallet calls
//   practice — standalone virtual credit, sampling the published weights offline (practice build only)
// The outcome and every balance shown in live play come from the RGS response. Nothing in the
// presentation layer can pick, change or re-request an outcome.
import { API } from './money.js';

export const launch = new URLSearchParams(location.search);
const EVENT_TYPES = new Set(['spinStart', 'reveal', 'win', 'tumble', 'spinWin', 'freeSpinTrigger', 'freeSpinRetrigger', 'finalWin']);

export class PlatformError extends Error { constructor(code, msg, status) { super(msg || code); this.code = code; this.status = status; } }

export function originFor(host) {
  if (!host) throw new PlatformError('CONNECT', 'missing rgs_url');
  let url;
  try { url = new URL(/^[a-z]+:\/\//i.test(host) ? host : 'https://' + host); } catch { throw new PlatformError('CONNECT', 'invalid rgs_url'); }
  if (url.protocol !== 'https:' || url.username || url.password || (url.pathname !== '/' && url.pathname !== '') || url.search || url.hash) throw new PlatformError('CONNECT', 'invalid rgs_url');
  return url.origin;
}

/** Structural validation of a round's events before anything is shown. */
export function checkedEvents(state, config) {
  const events = Array.isArray(state) ? state : state && Array.isArray(state.events) ? state.events : null;
  if (!events || !events.length || events[events.length - 1].type !== 'finalWin') throw new PlatformError('ROUND', 'missing round data');
  const okSym = s => Number.isInteger(s) && ((s >= 0 && s <= 9) || config.ornaments.includes(s - 1000));
  const nn = n => Number.isFinite(n) && n >= 0;
  events.forEach((e, i) => {
    if (!e || !EVENT_TYPES.has(e.type)) throw new PlatformError('ROUND', 'unknown event');
    if (e.type === 'reveal' && !(Array.isArray(e.board) && e.board.length === 6 && e.board.every(c => Array.isArray(c) && c.length === 5 && c.every(okSym)))) throw new PlatformError('ROUND', 'invalid board');
    if (e.type === 'tumble' && !(Array.isArray(e.new) && e.new.length === 6 && e.new.every(c => Array.isArray(c) && c.length <= 5 && c.every(okSym)))) throw new PlatformError('ROUND', 'invalid refill');
    if (['win', 'spinWin', 'finalWin'].includes(e.type) && !nn(e.amount)) throw new PlatformError('ROUND', 'invalid amount');
    if(e.type==='spinWin' && (!Number.isSafeInteger(e.multiplier)||e.multiplier<1||!nn(e.raw)||!nn(e.fsTotal)))throw new PlatformError('ROUND','invalid multiplier event');
    if (e.type === 'win' && !(Array.isArray(e.clusters) && e.clusters.every(c => Array.isArray(c) && c.length === 3 && c.every(nn)))) throw new PlatformError('ROUND', 'invalid win');
    if (e.type === 'freeSpinTrigger' && !Number.isInteger(e.spins)) throw new PlatformError('ROUND', 'invalid trigger');
    if (e.type === 'freeSpinRetrigger' && !Number.isInteger(e.added)) throw new PlatformError('ROUND', 'invalid retrigger');
  });
  return events;
}

/** Maps math mode keys to the names the RGS uses (case can differ) and costs. */
function mapModes(config, gameModes) {
  const modes = {};
  for (const [key, [cost]] of Object.entries(config.modes)) modes[key] = { key, name: key, cost, maxBet: Infinity, enabled: true };
  if (Array.isArray(gameModes) && gameModes.length) {
    for (const m of Object.values(modes)) m.enabled = false;
    for (const gm of gameModes) {
      const key = String(gm.mode || '').toLowerCase(); const m = modes[key];
      if (!m) continue;
      if (Number(gm.costMultiplier) !== m.cost) continue;          // cost disagreement: mode not offered
      m.name = gm.mode; m.enabled = true; if (Number.isSafeInteger(gm.maxBet) && gm.maxBet > 0) m.maxBet = gm.maxBet;
    }
  }
  return modes;
}
const modeKeyOf = (name) => String(name || '').toLowerCase();

/* ---------------- live RGS ---------------- */
function liveBackend(config) {
  const sessionID = launch.get('sessionID');
  let origin = null;
  async function post(path, body, { timeout = 20000 } = {}) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeout);
    let res;
    try { res = await fetch(origin + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionID, ...body }), signal: ctl.signal, credentials: 'omit' }); }
    catch (e) { throw new PlatformError('NET', 'network'); }
    finally { clearTimeout(timer); }
    let data = null; try { data = await res.json(); } catch { /* plain-text bodies */ }
    if (!res.ok) {
      if (res.status === 423) throw new PlatformError('PAUSED', 'paused', 423);
      if (res.status === 429) throw new PlatformError((data && data.error) || 'ERR_ACT', 'slow down', 429);
      throw new PlatformError((data && data.error) || (res.status >= 500 ? 'ERR_GEN' : 'ERR_VAL'), data && data.message, res.status);
    }
    return data || {};
  }
  const amountOf = b => { if (!b || !Number.isSafeInteger(b.amount)) throw new PlatformError('ERR_GEN', 'invalid balance'); return b.amount; };
  function unpackRound(r) {
    if (!r) return null;
    const events = checkedEvents(r.state, config);
    if (!Number.isSafeInteger(r.amount) || r.amount <= 0) throw new PlatformError('ROUND', 'invalid round amount');
    return { betID: r.betID, amount: r.amount, payout: Number.isSafeInteger(r.payout) ? r.payout : null, payoutMultiplier: r.payoutMultiplier,
      active: r.active !== false, mode: modeKeyOf(r.mode), events, event: typeof r.event === 'string' ? r.event : null };
  }
  return {
    kind: 'live',
    async init() {
      origin = originFor(launch.get('rgs_url'));
      if (!sessionID) throw new PlatformError('CONNECT', 'missing sessionID');
      const r = await post('/wallet/authenticate', { language: launch.get('lang') || 'en' });
      const c = r.config || {};
      const min = Number.isSafeInteger(c.minBet) ? c.minBet : 1, max = Number.isSafeInteger(c.maxBet) ? c.maxBet : Number.MAX_SAFE_INTEGER, step = Number.isSafeInteger(c.stepBet) && c.stepBet > 0 ? c.stepBet : 1;
      let levels = (Array.isArray(c.betLevels) ? c.betLevels : []).filter(n => Number.isSafeInteger(n) && n >= min && n <= max && n % step === 0);
      if (!levels.length) throw new PlatformError('ERR_VAL', 'no bet levels');
      levels = [...new Set(levels)].sort((a, b) => a - b);
      const round = r.round && r.round.active !== false ? unpackRound(r.round) : null;
      return { balance: amountOf(r.balance), currency: r.balance.currency, betLevels: levels, defaultBet: c.defaultBetLevel, modes: mapModes(config, c.gameModes),
        jurisdiction: c.jurisdiction || {}, activeRound: round };
    },
    async play(amount, modeName) {
      let r;
      try { r = await post('/wallet/play', { amount, mode: modeName }); }
      catch (e) {
        if (e.code === 'NET') {        // the debit may or may not have happened: ask the RGS, never resend blindly
          const a = await post('/wallet/authenticate', { language: launch.get('lang') || 'en' });
          if (a.round && a.round.active !== false) return { balance: amountOf(a.balance), round: unpackRound(a.round), recovered: true };
          throw e;
        } else throw e;
      }
      return { balance: amountOf(r.balance), round: unpackRound(r.round) };
    },
    async endRound() {
      for (let attempt = 0; ; attempt++) {
        try { return { balance: amountOf((await post('/wallet/end-round', {})).balance) }; }
        catch (e) {
          if (e.code === 'ERR_VAL' && attempt > 0) return { balance: amountOf((await post('/wallet/balance', {})).balance), alreadySettled: true };  // settled by an earlier attempt
          if (!['NET', 'ERR_GEN', 'ERR_ACT', 'PAUSED'].includes(e.code) || attempt >= 6) throw e;
          await new Promise(ok => setTimeout(ok, Math.min(8000, 600 * 2 ** attempt)));
        }
      }
    },
    async event(value) { try { await post('/bet/event', { event: String(value).slice(0, 32) }, { timeout: 8000 }); } catch { /* progress marker only */ } },
    async balance() { return amountOf((await post('/wallet/balance', {})).balance); },
  };
}

/* ---------------- replay ---------------- */
function replayBackend(config) {
  return {
    kind: 'replay',
    async init() {
      const keys = ['game', 'version', 'mode', 'event'];
      const parts = keys.map(k => { const v = launch.get(k); if (!v || !/^[-A-Za-z0-9_.]{1,100}$/.test(v)) throw new PlatformError('REPLAY', 'incomplete replay link'); return encodeURIComponent(v); });
      const url = originFor(launch.get('rgs_url')) + '/bet/replay/' + parts.join('/');
      let res; try { res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch { throw new PlatformError('REPLAY', 'network'); }
      if (!res.ok) throw new PlatformError('REPLAY', 'not found');
      const r = await res.json();
      const events = checkedEvents(r.state, config);
      const final = events[events.length - 1].amount;
      if (!Number.isFinite(r.payoutMultiplier) || Math.abs(r.payoutMultiplier - final) > 1e-6) throw new PlatformError('REPLAY', 'totals disagree');
      const amt = Number(launch.get('amount'));
      const amount = Number.isSafeInteger(amt) && amt > 0 ? amt : API;
      const modeKey = modeKeyOf(launch.get('mode'));
      const cost = Number.isFinite(r.costMultiplier) && r.costMultiplier > 0 ? r.costMultiplier : (config.modes[modeKey] ? config.modes[modeKey][0] : 1);
      return { balance: null, currency: launch.get('currency') || 'USD', betLevels: [amount], defaultBet: amount, modes: mapModes(config, null), jurisdiction: {},
        replay: { amount, cost, modeKey, modeName: launch.get('mode'), payoutMultiplier: r.payoutMultiplier, events } };
    },
    async play() { throw new PlatformError('REPLAY', 'no play in replay'); },
    async endRound() { return { balance: null }; }, async event() {}, async balance() { return null; },
  };
}

/* ---------------- practice (virtual credit) ---------------- */
function practiceBackend(config, offline) {
  const KEY = 'frostbell.practice.v2';
  const levels = [100000, 200000, 400000, 1000000, 2000000, 4000000, 10000000, 20000000, 50000000, 100000000];
  let st = { balance: 10000 * API, pending: null };
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Number.isSafeInteger(s.balance)) st = s; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
  const cum = new Map();
  function sample(mode) {
    const lk = offline.lookup[mode];
    if (!cum.has(mode)) {
      const tags = atob(lk.tags), tab = new Float64Array(tags.length); let s = 0;
      for (let i = 0; i < tags.length; i++) { s += lk.table[tags.charCodeAt(i)]; tab[i] = s; }
      cum.set(mode, tab);
    }
    const tab = cum.get(mode), total = tab[tab.length - 1];
    const bound = 2 ** 53 - (2 ** 53 % total); let draw;
    do { const u = crypto.getRandomValues(new Uint32Array(2)); draw = u[0] * 2097152 + (u[1] >>> 11); } while (draw >= bound);
    const target = draw % total; let lo = 0, hi = tab.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (target < tab[mid]) hi = mid; else lo = mid + 1; }
    return lo + 1;
  }
  const roundFor = (mode, id, amount, extra = {}) => {
    const book = offline.generate(mode, id); delete book.attempts;
    const payout = Math.round(book.payoutMultiplier * amount / 100);
    return { betID: `practice-${mode}-${id}-${Date.now()}`, bookId: id, amount, payout, payoutMultiplier: book.payoutMultiplier / 100, active: payout > 0, mode, events: book.events, event: null, ...extra };
  };
  return {
    kind: 'practice', levels,
    async init() {
      return { balance: st.balance, currency: 'FUN', betLevels: levels, defaultBet: 1000000, modes: mapModes(config, null), jurisdiction: {}, activeRound: st.pending };
    },
    async play(amount, modeName) {
      if (st.pending) throw new PlatformError('ERR_VAL', 'round already active');
      const mode = modeKeyOf(modeName), cost = config.modes[mode][0];
      if (!levels.includes(amount)) throw new PlatformError('ERR_VAL', 'invalid amount');
      if (st.balance < amount * cost) throw new PlatformError('ERR_IPB');
      st.balance -= amount * cost;
      const round = roundFor(mode, sample(mode), amount);
      st.pending = round.active ? round : null; save();
      return { balance: st.balance, round };
    },
    async endRound() {
      if (!st.pending) throw new PlatformError('ERR_VAL', 'no active round');
      st.balance += st.pending.payout; st.pending = null; save(); return { balance: st.balance };
    },
    async event(v) { if (st.pending) { st.pending.event = String(v).slice(0, 32); save(); } },
    async balance() { return st.balance; },
    /** Scripted demo round from a fixed event ID: shown with a label and never touches the balance. */
    demoRound(mode, id, amount) { return roundFor(mode, id, amount, { demo: true, active: false }); },
    reset() { st = { balance: 10000 * API, pending: null }; save(); return st.balance; },
  };
}

export function createPlatform(config, offline) {
  const replay = launch.get('replay') === 'true';
  const live = !replay && (launch.has('sessionID') || launch.has('rgs_url'));
  const social = launch.get('social') === 'true';
  let backend;
  if (replay) backend = replayBackend(config);
  else if (live || !offline) backend = liveBackend(config);
  else backend = practiceBackend(config, offline);
  backend.social = social;
  return backend;
}
