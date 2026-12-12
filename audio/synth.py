"""Frostbell Fortune — original music and sound effects, synthesised from code.

Run:  python audio/synth.py   ->  web/public/audio/*.mp3 (and audio/wav/*.wav masters)

Everything is generated here: FM bells and celesta, Karplus-Strong pizzicato, formant choir,
filtered-noise sleigh bells and brushes, and a convolution reverb built from a synthetic
impulse response. Melodies are composed procedurally from the chord progressions below with
a fixed seed (no existing melody is quoted). Requires numpy, scipy and ffmpeg.
"""
import subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
ROOT = Path(__file__).resolve().parent
WAV = ROOT / 'wav'; WAV.mkdir(exist_ok=True)
OUT = ROOT.parent / 'web/public/audio'; OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(20261211)

def t_(d): return np.arange(int(d * SR)) / SR
def midi(n): return 440.0 * 2 ** ((n - 69) / 12)
def env(n, a=.005, d=.3, s=0., r=.1, total=None):
    total = total or n / SR; tt = np.arange(n) / SR
    e = np.where(tt < a, tt / max(a, 1e-6), np.exp(-(tt - a) / max(d, 1e-6)) * (1 - s) + s)
    rel = np.clip((total - tt) / max(r, 1e-6), 0, 1); return e * rel
def lp(x, f, order=2): return sosfilt(butter(order, min(f, SR * .45), 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, min(hi, SR * .45)], 'band', fs=SR, output='sos'), x)

# ---------- instruments ----------
def bell(f, dur=2.5, bright=1.0, amp=1.0):
    tt = t_(dur); out = np.zeros_like(tt)
    for ratio, a, dec in [(1, 1, 1.2), (2.0, .55, .9), (2.76, .45, .55), (5.4, .25 * bright, .3), (8.93, .12 * bright, .16), (.5, .25, 1.6)]:
        out += a * np.sin(2 * np.pi * f * ratio * tt + rng.random() * 6) * np.exp(-tt / (dec * dur / 2.5))
    out *= np.minimum(1, tt / .002)
    return out * amp / 2.2
def celesta(f, dur=1.4, amp=1.0):
    tt = t_(dur); mod = np.sin(2 * np.pi * f * 3.5 * tt) * 1.8 * np.exp(-tt * 7)
    x = np.sin(2 * np.pi * f * tt + mod) * np.exp(-tt * 3.2) + .25 * np.sin(2 * np.pi * f * 4 * tt) * np.exp(-tt * 9)
    return x * np.minimum(1, tt / .003) * amp * .6
def glock(f, dur=1.2, amp=1.0):
    tt = t_(dur); x = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 2.5) + .4 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt * 6) + .2 * np.sin(2 * np.pi * f * 5.4 * tt) * np.exp(-tt * 11)
    return x * np.minimum(1, tt / .001) * amp * .45
def pluck(f, dur=.9, amp=1.0, bright=.5):
    n = int(dur * SR); p = max(2, int(SR / f)); buf = (rng.random(p) * 2 - 1) * np.linspace(1, bright, p)
    out = np.zeros(n); out[:p] = buf
    for i in range(p, n, p):
        seg = out[i - p:i]; nxt = .5 * (seg + np.roll(seg, 1)) * .996
        out[i:i + p] = nxt[:min(p, n - i)]
    return lp(out, 2600) * env(n, .002, .35, 0, .08) * amp
def bass(f, dur=.5, amp=1.0):
    tt = t_(dur); x = np.sin(2 * np.pi * f * tt) + .3 * np.sin(4 * np.pi * f * tt) + .12 * np.sin(6 * np.pi * f * tt)
    return x * env(len(tt), .006, .35, .15, .06) * amp * .55
def saw(f, tt, detune=0):
    ph = (f * (1 + detune) * tt) % 1.0; return 2 * ph - 1
def pad(freqs, dur, amp=1.0, cutoff=1800):
    tt = t_(dur); x = np.zeros_like(tt)
    for f in freqs:
        for d in (-.004, 0, .0045): x += saw(f, tt, d)
    x = lp(x / (3 * len(freqs)), cutoff, 2)
    return x * env(len(tt), .35, 9, 1, .6) * amp
def choir(freqs, dur, amp=1.0, vowel='a'):
    tt = t_(dur); vib = 1 + .005 * np.sin(2 * np.pi * 5.1 * tt)
    src = np.zeros_like(tt)
    for f in freqs:
        ph = np.cumsum(f * vib / SR) % 1.0; src += 2 * ph - 1
    F = {'a': [(800, 1), (1150, .5), (2900, .25)], 'o': [(450, 1), (800, .45), (2830, .15)]}[vowel]
    x = sum(g * bp(src, f * .9, f * 1.1) for f, g in F)
    return x / len(freqs) * env(len(tt), .25, 9, 1, .5) * amp * 1.6
def shaker(dur=.12, amp=1.0, tone=7500):
    n = int(dur * SR); x = rng.standard_normal(n); x = bp(x, tone * .7, tone * 1.4)
    return x * env(n, .003, dur / 3.5, 0, .02) * amp * .5
def sleighbells(dur=.18, amp=1.0):
    n = int(dur * SR); tt = np.arange(n) / SR; x = np.zeros(n)
    for _ in range(9):
        f = rng.uniform(4800, 9500); off = int(rng.uniform(0, .03) * SR)
        y = np.sin(2 * np.pi * f * tt) * np.exp(-tt * rng.uniform(25, 45)); x[off:] += y[:n - off]
    x += .6 * shaker(dur, 1, 8000)[:n]
    return x * amp * .28
def thump(f=70, dur=.25, amp=1.0):
    tt = t_(dur); sweep = f * (1 + 1.5 * np.exp(-tt * 40)); x = np.sin(2 * np.pi * np.cumsum(sweep) / SR) * np.exp(-tt * 18)
    return x * amp
def noise_whoosh(dur=.5, lo=300, hi=3000, amp=1.0, rise=True):
    n = int(dur * SR); x = rng.standard_normal(n); cut = np.linspace(lo, hi, n) if rise else np.linspace(hi, lo, n)
    y = np.zeros(n); blocks = 32
    for b in range(blocks):
        s, e = b * n // blocks, (b + 1) * n // blocks; y[s:e] = lp(x[s:e] * 1.0, cut[(s + e) // 2])[:e - s]
    shape = np.sin(np.linspace(0, np.pi, n)) ** (1.5 if rise else .7)
    return y * shape * amp * .6

# ---------- mixing helpers ----------
class Track:
    def __init__(self, dur): self.L = np.zeros(int(dur * SR) + SR * 4); self.R = np.zeros_like(self.L)
    def add(self, x, at, pan=0., gain=1.):
        i = int(at * SR); n = min(len(x), len(self.L) - i)
        if n <= 0: return
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        self.L[i:i + n] += x[:n] * gain * l * 1.414; self.R[i:i + n] += x[:n] * gain * r * 1.414
def impulse(dur=2.4, bright=6000, seed=3):
    g = np.random.default_rng(seed); n = int(dur * SR); tt = np.arange(n) / SR
    irs = []
    for ch in range(2):
        x = g.standard_normal(n) * np.exp(-tt * 3.0) * np.minimum(1, tt / .012); x = lp(x, bright); x[:int(.01 * SR)] *= np.linspace(0, 1, int(.01 * SR)); irs.append(x / np.sqrt(np.sum(x ** 2)))
    return irs
IR = impulse()
def reverb(L, R, wet=.28):
    return L + wet * fftconvolve(L, IR[0])[:len(L)], R + wet * fftconvolve(R, IR[1])[:len(R)]
def master(L, R, peak=.89):
    m = max(np.max(np.abs(L)), np.max(np.abs(R)), 1e-9)
    L, R = L / m, R / m
    L, R = np.tanh(L * 1.25) / np.tanh(1.25), np.tanh(R * 1.25) / np.tanh(1.25)
    return L * peak, R * peak
def write(name, L, R, loop=False, kbps=128):
    import wave
    st = np.stack([L, R], 1); pcm = (np.clip(st, -1, 1) * 32767).astype('<i2')
    path = WAV / f'{name}.wav'
    with wave.open(str(path), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(path), '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k', str(OUT / f'{name}.mp3')], check=True)

# ---------- music ----------
CHORDS = {  # midi chord tones (root position, mid register)
    'Dmaj7': [50, 54, 57, 61], 'Bm7': [47, 50, 54, 57], 'Em7': [52, 55, 59, 62], 'A7': [45, 49, 52, 55],
    'F#m7': [54, 57, 61, 64], 'Gmaj7': [55, 59, 62, 66], 'A7sus': [45, 50, 52, 55], 'E7': [52, 56, 59, 62],
    'Gm6': [55, 58, 62, 64], 'Bbmaj7': [46, 50, 53, 57], 'C7': [48, 52, 55, 58], 'Fmaj7': [53, 57, 60, 64],
}
SCALE_D = [62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81, 83]

def compose_melody(prog, bars_beats, seed):
    """Original melody: chord-tone targets on strong beats, stepwise passing tones between."""
    g = np.random.default_rng(seed); notes = []; prev = 74
    rhythm_bank = [[(0, 1.5), (1.5, .5), (2, 1), (3, 1)], [(0, .5), (.5, .5), (1, 1), (2, 2)], [(0, 1), (1, 1), (2, 1.5), (3.5, .5)], [(0, 3), (3, 1)]]
    for bar, ch in enumerate(prog):
        tones = [n + 12 * k for n in CHORDS[ch] for k in (1, 2)]
        rhythm = rhythm_bank[(bar * 3 + (bar // 4)) % len(rhythm_bank)] if bar % 4 != 3 else rhythm_bank[3]
        for (b, d) in rhythm:
            strong = b in (0, 2)
            cands = [n for n in tones if 66 <= n <= 86] if strong else [n for n in SCALE_D + [x + 12 for x in SCALE_D[:4]] if abs(n - prev) <= 4]
            if not cands: cands = tones
            weights = np.array([1 / (1 + abs(n - prev)) for n in cands]); weights /= weights.sum()
            n = int(g.choice(cands, p=weights)); notes.append((bar * bars_beats + b, d, n)); prev = n
    return notes

def song(name, prog, bpm, transpose, intensity, seed):
    beat = 60 / bpm; bars = len(prog); dur = bars * 4 * beat; tr = Track(dur)
    mel = compose_melody(prog, 4, seed)
    for b, d, n in mel:
        f = midi(n + transpose)
        tr.add(celesta(f, max(.6, d * beat * 1.6)), b * beat, pan=-.15, gain=.55)
        if intensity > 0: tr.add(glock(f * 2, .8), b * beat, pan=.35, gain=.12 * intensity)
    swing = .58
    for bar, ch in enumerate(prog):
        t0 = bar * 4 * beat; tones = [n + transpose for n in CHORDS[ch]]
        tr.add(pad([midi(n) for n in tones[1:]], 4 * beat + .3, cutoff=1400 + 900 * intensity), t0, gain=.16)
        if intensity > 0: tr.add(choir([midi(n + 12) for n in tones[1:3]], 4 * beat + .2, vowel='a' if bar % 2 else 'o'), t0, pan=.1, gain=.08 * intensity)
        root = tones[0] - 12; walk = [root, root + 7, root + 4 if bar % 2 else root + 9, CHORDS[prog[(bar + 1) % bars]][0] + transpose - 13]
        for i, n in enumerate(walk):
            tr.add(pluck(midi(n), .7, 1.1), t0 + i * beat, pan=.05, gain=.9)
            tr.add(bass(midi(n), beat * .9), t0 + i * beat, gain=.35)
        for i in range(4):          # chord stabs (pizzicato) on the off-beats
            if i % 2 == 1:
                for k, n in enumerate(tones[1:]): tr.add(pluck(midi(n + 12), .5, .5, .8), t0 + (i + .02 * k) * beat, pan=.4 - k * .25, gain=.35)
        for i in range(8):          # brushes + sleigh bells
            at = t0 + (i // 2) * beat + (i % 2) * swing * beat
            tr.add(shaker(.09, 1, 6500), at, pan=.5, gain=.18 if i % 2 else .1)
            if i % 4 == 2 or (intensity > 0 and i % 2 == 1): tr.add(sleighbells(.22), at, pan=-.45, gain=.55 + .25 * intensity)
        if intensity > 0:
            tr.add(thump(55, .5), t0, gain=.6 * intensity); tr.add(thump(55, .4), t0 + 2 * beat, gain=.35 * intensity)
    L, R = reverb(tr.L, tr.R, .3)
    n = int(dur * SR); tail = len(L) - n
    L[:tail] += L[n:]; R[:tail] += R[n:]                 # wrap the reverb tail -> seamless loop
    L, R = master(L[:n], R[:n], .82)
    # one extra periodic second so the player can loop [0.25s, 0.25s + period] seamlessly
    # whatever MP3 encoder delay the browser's decoder keeps or trims
    L, R = np.concatenate([L, L[:SR]]), np.concatenate([R, R[:SR]])
    write(name, L, R, loop=True, kbps=112)
    print(name, f'{dur:.1f}s')

def music():
    A = ['Dmaj7', 'Bm7', 'Em7', 'A7', 'Dmaj7', 'F#m7', 'Gmaj7', 'A7sus', 'Gmaj7', 'F#m7', 'Em7', 'A7', 'Bm7', 'E7', 'Em7', 'A7']
    song('music_base', A, 98, 0, 0, 7)
    F = ['Bm7', 'Gmaj7', 'Em7', 'A7', 'Bm7', 'Gmaj7', 'E7', 'A7sus', 'Gmaj7', 'A7', 'F#m7', 'Bm7', 'Em7', 'A7', 'Dmaj7', 'A7']
    song('music_free', F, 124, 5, 1, 11)

# ---------- sound effects ----------
def sfx(name, fn, wet=.18, peak=.9):
    tr = Track(4); fn(tr); L, R = reverb(tr.L, tr.R, wet); L, R = master(L, R, peak)
    lvl = np.convolve(np.abs(L) + np.abs(R), np.ones(512) / 512, 'same')
    nz = np.nonzero(lvl > .004)[0]; end = min(len(L), (nz[-1] + int(.05 * SR)) if len(nz) else SR // 10)
    L, R = L[:end].copy(), R[:end].copy(); fade = min(len(L), int(.06 * SR)); L[-fade:] *= np.linspace(1, 0, fade); R[-fade:] *= np.linspace(1, 0, fade)
    write(name, L, R, kbps=96)

def spin():
    """A felt-lined wooden switch, accelerating brass ratchet and a short D/A resonance."""
    g = np.random.default_rng(51024)
    tr = Track(.4)
    def hit(freq, decay, brightness):
        t = t_(.11)
        transient = lp(g.normal(size=t.size),brightness)
        return (1-np.exp(-t/.00065)) * (
            np.exp(-t/decay)*(np.sin(2*np.pi*freq*t)+.26*np.sin(2*np.pi*freq*2.39*t))+
            1.1*np.exp(-t/.004)*transient)
    tr.add(hit(245,.019,4100),0,gain=.72)
    tr.add(hit(147,.03,2400),.011,gain=.53)
    for i,at in enumerate([.033,.077,.111,.138,.16,.179,.196]):
        tr.add(hit(550+i*31,.006,3300),at,pan=-.34+i*.11,gain=.215*(.83**i))
    t=t_(.34)
    for f,at,pan in [(587.33,.006,-.11),(880,.057,.11)]:
        tone=np.sin(2*np.pi*f*t)+.16*np.sin(4*np.pi*f*t)*np.exp(-t/.021)
        tr.add(tone*env(len(t),.003,.058,0,.12),at,pan=pan,gain=.125)
    for pan in [-.47,.47]:
        air=sosfilt(butter(2,[260,1560],btype='bandpass',fs=SR,output='sos'),g.normal(size=t.size))
        tr.add(air*np.sin(np.pi*t/.34)**2,.008,pan=pan,gain=.17)
    n=int(.4*SR)
    L,R=master(tr.L[:n],tr.R[:n],.69)
    write('spin',L,R,kbps=160)

def effects():
    spin()
    for i, base in enumerate([0, 2, 4]):
        sfx(f'land{i}', lambda t, base=base: (t.add(thump(90 + base * 6, .18), 0, gain=.9), t.add(shaker(.05, 1, 3000), 0, gain=.35), t.add(glock(midi(79 + base), .3), .004, pan=-.2 + base * .1, gain=.12)), wet=.08)
    sfx('land_sleigh', lambda t: ([t.add(sleighbells(.25), i * .045, pan=(i - 3) * .15, gain=.9) for i in range(7)], t.add(bell(midi(81), 1.6), 0, gain=.5), t.add(bell(midi(88), 1.2), .08, gain=.3)), wet=.25)
    sfx('land_ornament', lambda t: (t.add(bell(midi(96), .7, 1.4), 0, gain=.55), t.add(bell(midi(103), .5, 1.6), .025, gain=.3)), wet=.22)
    sfx('anticipation', lambda t: (t.add(noise_whoosh(1.6, 300, 7000, 1), 0, gain=.45), [t.add(sleighbells(.2), .1 + i * (.2 - i * .012), pan=np.sin(i) * .5, gain=.25 + i * .05) for i in range(12)], t.add(choir([midi(69), midi(76)], 1.7), 0, gain=.35)), wet=.3)
    for lvl in range(6):
        notes = [74, 78, 81, 86, 90]
        sfx(f'win{lvl}', lambda t, lvl=lvl: [t.add(celesta(midi(n + lvl * 2), 1.2), i * .055, pan=(i - 2) * .2, gain=.6) for i, n in enumerate(notes[:3 + min(2, lvl)])] + [t.add(bell(midi(86 + lvl * 2), 1.4), .16, gain=.35)], wet=.3)
    sfx('burst', lambda t: (t.add(noise_whoosh(.25, 3000, 9000, 1, rise=False), 0, gain=.45), [t.add(glock(midi(96 + k * 3), .25), .01 * k, pan=(k - 2) * .3, gain=.12) for k in range(5)], t.add(shaker(.1, 1, 2500), 0, gain=.5)), wet=.2)
    sfx('refill', lambda t: t.add(noise_whoosh(.32, 600, 2500, 1, rise=False), 0, gain=.35), wet=.1)
    for k in range(5):
        sfx(f'collect{k}', lambda t, k=k: (t.add(bell(midi(88 + k * 2), 1.1, 1.5), 0, gain=.6), t.add(noise_whoosh(.35, 1500, 8000, 1), .02, gain=.2)), wet=.28)
    sfx('multiply', lambda t: (t.add(bell(midi(50), 3.2, .7), 0, gain=.9), t.add(bell(midi(62), 2.6), 0, gain=.5), t.add(thump(48, .6), 0, gain=.9), t.add(noise_whoosh(.6, 200, 4000, 1, rise=False), 0, gain=.3), t.add(choir([midi(62), midi(69), midi(74)], 1.6), .02, gain=.35)), wet=.35)
    sfx('scatter_win', lambda t: ([t.add(sleighbells(.3), i * .06, pan=np.sin(i * 1.7) * .6, gain=.8) for i in range(22)], [t.add(bell(midi(n), 2.2), .1 + j * .12, gain=.5) for j, n in enumerate([74, 78, 81, 86])], t.add(choir([midi(62), midi(69), midi(74), midi(78)], 2.4), 0, gain=.45)), wet=.35)
    def fanfare(t, notes, step=.13, tail=2.4):
        for j, n in enumerate(notes):
            t.add(bell(midi(n), tail), j * step, pan=(j % 3 - 1) * .3, gain=.45); t.add(celesta(midi(n + 12), 1.2), j * step, gain=.35)
        t.add(choir([midi(notes[0]), midi(notes[0] + 7), midi(notes[0] + 12)], tail + .6), 0, gain=.5)
        t.add(thump(50, .7), 0, gain=.8); t.add(thump(50, .7), len(notes) * step, gain=.8)
        [t.add(sleighbells(.25), k * .09, pan=np.sin(k) * .5, gain=.4) for k in range(int((len(notes) * step + 1) / .09))]
    sfx('fs_intro', lambda t: fanfare(t, [62, 66, 69, 74, 78, 81, 86]), wet=.35)
    sfx('fs_outro', lambda t: fanfare(t, [74, 69, 71, 74, 78, 86], .16, 2.8), wet=.4)
    sfx('retrigger', lambda t: ([t.add(bell(midi(n), 1.6), j * .09, gain=.5) for j, n in enumerate([81, 86, 90, 93])], [t.add(sleighbells(.25), k * .07, gain=.5) for k in range(10)]), wet=.3)
    for k, base in enumerate([62, 65, 67, 69, 74]):
        sfx(f'bigwin{k}', lambda t, base=base: fanfare(t, [base, base + 4, base + 7, base + 12, base + 16], .1, 3.0), wet=.35)
    sfx('tick', lambda t: t.add(glock(midi(98), .09), 0, gain=.5), wet=.02)
    sfx('countup_end', lambda t: (t.add(bell(midi(86), 2), 0, gain=.6), t.add(bell(midi(93), 1.6), .05, gain=.4), t.add(thump(60, .4), 0, gain=.5)), wet=.3)
    sfx('click', lambda t: (t.add(glock(midi(91), .08), 0, gain=.5), t.add(shaker(.02, 1, 5000), 0, gain=.2)), wet=.02)
    sfx('buy', lambda t: ([t.add(bell(midi(n), 1.4), j * .07, gain=.45) for j, n in enumerate([74, 81, 86])], t.add(sleighbells(.3), 0, gain=.6)), wet=.25)
    sfx('maxwin', lambda t: (fanfare(t, [62, 66, 69, 74, 78, 81, 86, 90], .11, 3.4), t.add(bell(midi(38), 3.6, .6), 0, gain=.8)), wet=.4)

if __name__ == '__main__':
    which = sys.argv[1:] or ['music', 'effects']
    if 'effects' in which: effects()
    elif 'spin' in which: spin()
    if 'music' in which: music()
    print('audio written to', OUT)
