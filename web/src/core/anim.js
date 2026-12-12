// Frame clock + tweens. Presentation only: nothing here can see or change round outcomes.
// Speed: 1 normal, >1 turbo. "Skip" fast-forwards every running tween to its end.
export const Ease = {
  linear: t => t,
  inQuad: t => t * t,
  outQuad: t => 1 - (1 - t) * (1 - t),
  inOutQuad: t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inCubic: t => t * t * t,
  outBack: (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  outElastic: t => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (2 * Math.PI) / 3) + 1),
  outBounce: t => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375;
    return n * (t -= 2.625 / d) * t + .984375;
  },
};

class Clock {
  constructor() {
    this.speed = 1; this.time = 0; this.tweens = new Set(); this.waits = new Set(); this.frameHooks = new Set();
    this.reducedMotion = false;
  }
  setSpeed(s) { this.speed = s; }
  /** Advance by real seconds dt. */
  tick(dt) {
    const d = dt * this.speed; this.time += d;
    for (const tw of [...this.tweens]) tw._step(d);
    for (const w of [...this.waits]) { w.left -= d; if (w.left <= 0) { this.waits.delete(w); w.resolve(); } }
    for (const f of this.frameHooks) f(dt, d);
  }
  /** Finish everything in flight immediately (slam-stop / skip). */
  skip() {
    for (const tw of [...this.tweens]) tw.finish();
    for (const w of [...this.waits]) { this.waits.delete(w); w.resolve(); }
  }
  wait(sec) {
    if (sec <= 0) return Promise.resolve();
    return new Promise(resolve => this.waits.add({ left: sec, resolve }));
  }
  tween(opts) { const t = new Tween(this, opts); this.tweens.add(t); return t.promise; }
  onFrame(f) { this.frameHooks.add(f); return () => this.frameHooks.delete(f); }
}

class Tween {
  constructor(clock, { duration = .3, delay = 0, ease = Ease.outQuad, update, complete }) {
    this.clock = clock; this.duration = Math.max(1e-4, duration); this.delay = delay; this.ease = ease;
    this.update = update; this.complete = complete; this.t = -delay; this.done = false;
    this.promise = new Promise(r => (this.resolve = r));
  }
  _step(d) {
    if (this.done) return;
    this.t += d;
    if (this.t < 0) return;
    const k = Math.min(1, this.t / this.duration);
    this.update && this.update(this.ease(k), k);
    if (k >= 1) this.finish();
  }
  finish() {
    if (this.done) return;
    this.done = true; this.update && this.update(this.ease(1), 1);
    this.clock.tweens.delete(this); this.complete && this.complete(); this.resolve();
  }
}

export const clock = new Clock();
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
