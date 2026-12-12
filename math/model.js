/* Frostbell Fortune — shared deterministic round generator.
 *
 * Used by the book compiler (math/generate.cjs) and by the offline practice edition.
 * Rules are unchanged from the supplied prototype. Event IDs 1..naturalBooks of every mode
 * reproduce the supplied books exactly (checked by tests/math_regression.py).
 *
 * Addition (v2): base-mode IDs naturalBooks+1 .. naturalBooks+triggerBooks are samples from
 * the *conditional* distribution "base spin ends with 4+ sleighs". Each such ID retries its
 * base spin with an attempt-salted seed until the trigger occurs; nothing else changes.
 * The compiler weights these books by the measured trigger probability (see math/build.py).
 */
function frostModel(cfg) {
  const pays = Object.values(cfg.pay);
  function cumulative(weights) { let sum = 0; return weights.map(w => sum += w); }
  const tables = [cumulative(cfg.weights), cumulative(cfg.freeWeights)];
  const ornaments = cumulative(cfg.ornamentWeights);
  const natural = mode => cfg.modes[mode][3];
  const extra = mode => (cfg.triggerBooks && cfg.triggerBooks[mode]) || 0;

  function attempt(mode, id, salt, requireTrigger) {
    const [cost, initialSpins, initialMeter, count] = cfg.modes[mode];
    let state = (cfg.seed ^ Math.imul(id, 0x9e3779b1) ^ Math.imul(cost, 0x85ebca6b)) >>> 0 || 1;
    if (salt) state = ((state ^ Math.imul(salt, 0xc2b2ae35)) >>> 0) || 1;
    function random() { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) / 4294967296; }
    function choose(table) { const x = random() * table[table.length - 1]; let i = 0; while (x >= table[i]) i++; return i; }
    const events = [];
    const emit = (type, fields) => events.push({ index: events.length, type, ...fields });
    let left = initialSpins, meter = initialMeter, spin = 0, total = 0;
    if (left) emit('freeSpinTrigger', { scatters: 0, spins: left, scatterPay: 0, bought: true });
    do {
      const free = left > 0;
      if (free) { left--; spin++; }
      emit('spinStart', { mode: free ? 'free' : 'base', spin, left });
      function draw() { const s = choose(tables[Number(free)]); return s === 10 ? 1000 + cfg.ornaments[choose(ornaments)] : s; }
      let board = Array.from({ length: 6 }, () => Array.from({ length: 5 }, draw));
      if (id === count && (!free || spin === 1)) {
        const forced = [...Array(12).fill(8), 1100, ...Array.from({ length: 17 }, (_, i) => i % 8)];
        for (let i = 29; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [forced[i], forced[j]] = [forced[j], forced[i]]; }
        board = Array.from({ length: 6 }, (_, i) => forced.slice(i * 5, i * 5 + 5));
      }
      emit('reveal', { board });
      let raw = 0, tumble = 0, scatters = 0, mult = 0;
      while (true) {
        const totals = Array(10).fill(0); mult = 0;
        for (const col of board) for (const s of col) { if (s < 10) totals[s]++; else mult += s - 1000; }
        scatters = totals[9]; const clusters = []; let award = 0;
        for (let s = 0; s < 9; s++) {
          const n = totals[s]; if (n < 8) continue;
          const pay = pays[s][Number(n >= 10) + Number(n >= 12)]; clusters.push([s, n, pay]); award += Math.round(pay * 100);
        }
        if (!clusters.length) break;
        raw += award; emit('win', { clusters, amount: award / 100, tumble: ++tumble });
        const kept = board.map(col => col.filter(v => v >= 9 || totals[v] < 8));
        const fresh = kept.map(col => Array.from({ length: 5 - col.length }, draw));
        emit('tumble', { new: fresh }); board = kept.map((col, i) => fresh[i].concat(col));
      }
      if (raw) {
        if (free) meter += mult;
        const multiplier = Math.max(1, free ? meter : mult);
        const amount = Math.min(raw * multiplier, cfg.cap * 100 - total); total += amount;
        emit('spinWin', { raw: raw / 100, multiplier, amount: amount / 100, fsTotal: total / 100 });
      }
      if (total >= cfg.cap * 100) { if (requireTrigger) return null; break; }
      if (!free && scatters >= 4) {
        const scatterPay = Math.min(300, cfg.cap * 100 - total); total += scatterPay; left = 15;
        emit('freeSpinTrigger', { scatters, spins: 15, scatterPay: scatterPay / 100, bought: false });
      } else if (free && scatters >= 3) { left += 5; emit('freeSpinRetrigger', { added: 5 }); }
      else if (requireTrigger && !free) return null;
    } while (left && total < cfg.cap * 100);
    emit('finalWin', { amount: total / 100, capped: total === cfg.cap * 100 });
    return { id, events, payoutMultiplier: total };
  }

  /* Returns the book for an ID; `attempts` reports how many base spins a conditional ID needed. */
  function generate(mode, id) {
    // Same events as base, with a separate probability table selected by mode.
    if(mode==='ante')mode='base';
    if (!(id >= 1 && id <= natural(mode) + extra(mode))) throw RangeError('event id out of range');
    if (id <= natural(mode)) return attempt(mode, id, 0, false);
    for (let salt = 1; ; salt++) {
      const book = attempt(mode, id, salt, true);
      if (book) { book.attempts = salt; return book; }
    }
  }
  generate.size = mode => natural(mode) + extra(mode);
  generate.natural = natural;
  return generate;
}
if (typeof module !== 'undefined') module.exports = frostModel;
