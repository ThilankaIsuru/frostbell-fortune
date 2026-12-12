// Web Audio playback for the pre-rendered score and effects: music/effects buses, mute,
// crossfaded music themes and ducking for celebrations.
export const SOUND_NAMES = ['spin', 'land0', 'land1', 'land2', 'land_sleigh', 'land_ornament', 'anticipation', 'win0', 'win1', 'win2', 'win3', 'win4', 'win5',
  'burst', 'refill', 'collect0', 'collect1', 'collect2', 'collect3', 'collect4', 'multiply', 'scatter_win', 'fs_intro', 'fs_outro', 'retrigger',
  'bigwin0', 'bigwin1', 'bigwin2', 'bigwin3', 'bigwin4', 'tick', 'countup_end', 'click', 'buy', 'maxwin', 'music_base', 'music_free'];

// Music loop periods in seconds (16 bars at 98 and 124 bpm); see audio/synth.py.
const LOOPS = { music_base: 16 * 4 * 60 / 98, music_free: 16 * 4 * 60 / 124 };

export function createAudio(resolveUrl) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master, musicBus, sfxBus;
  const buffers = new Map(); const pending = new Map();
  const settings = { muted: false, music: .55, sfx: .85 };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('frostbell.audio') || '{}')); } catch {}
  const save = () => { try { localStorage.setItem('frostbell.audio', JSON.stringify(settings)); } catch {} };
  let musicNode = null, musicName = null, musicGain = null, wantMusic = null, duck = 1;

  function ensure() {
    if (!Ctx) return null;
    if (!ctx) {
      ctx = new Ctx();
      master = ctx.createGain(); master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.connect(master); sfxBus = ctx.createGain(); sfxBus.connect(master);
      apply();
      for (const n of SOUND_NAMES) load(n);
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
    return ctx;
  }
  function apply() {
    if (!ctx) return;
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(settings.muted ? 0 : 1, now, .03);
    musicBus.gain.setTargetAtTime(settings.music * duck, now, .25);
    sfxBus.gain.setTargetAtTime(settings.sfx, now, .03);
  }
  function load(name) {
    if (buffers.has(name) || pending.has(name)) return pending.get(name);
    const p = (async () => {
      try {
        const res = await fetch(resolveUrl(name));
        const data = await res.arrayBuffer();
        const buf = await new Promise((ok, bad) => ctx.decodeAudioData(data, ok, bad));
        buffers.set(name, buf);
        if (wantMusic === name && musicName !== name) startMusic(name);
      } catch (e) { /* missing sound: game stays playable silently */ }
    })();
    pending.set(name, p); return p;
  }
  function startMusic(name) {
    const buf = buffers.get(name); if (!buf) return;
    const now = ctx.currentTime;
    if (musicNode) { const g = musicGain, n = musicNode; g.gain.setTargetAtTime(0, now, .35); setTimeout(() => { try { n.stop(); } catch {} }, 1800); }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    if (LOOPS[name] && buf.duration > LOOPS[name] + .3) { src.loopStart = .25; src.loopEnd = .25 + LOOPS[name]; }
    const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, now, .5);
    src.connect(g); g.connect(musicBus); src.start(0, src.loopStart || 0); musicNode = src; musicGain = g; musicName = name;
  }
  return {
    settings,
    primeSpin() { if (ensure()) return load("spin"); },
    unlock() { return ensure()?.state === 'running'; },
    play(name, { rate = 1, gain = 1, delay = 0 } = {}) {
      if (!ensure() || settings.muted) return;
      const buf = buffers.get(name); if (!buf) return;
      const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
      const g = ctx.createGain(); g.gain.value = gain; src.connect(g); g.connect(sfxBus); src.start(ctx.currentTime + delay);
    },
    music(name) { wantMusic = name; if (!ensure()) return; if (buffers.has(name) && musicName !== name) startMusic(name); },
    duck(on) { duck = on ? .35 : 1; apply(); },
    setMuted(m) { settings.muted = m; save(); ensure(); apply(); },
    setVolume(kind, v) { settings[kind] = v; save(); apply(); },
    get ready() { return !!ctx; },
  };
}
