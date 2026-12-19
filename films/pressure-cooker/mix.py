"""Sound for "प्रेसर कुकरको सिट्ठी किन बज्छ?": Nepali narration + score + foley from the page's events → out/mix.wav

    $LIB/.venv/bin/python mix.py            (LIB = the Lemo-Opuscar library; events.json must be exported first)

Score: 96 bpm (bar = 2.5 s), D minor turning to D major when the whistle first lifts (35.35 s); vibraphone, glockenspiel, harp,
jazz bass, bowed vibraphone pads, a quiet plotter tick. Near-silences 17.4–18.4 s and 32.8–33.8 s (bowed pad only).
Narration compressed, then about 10 dB above music + foley by RMS; music dips 300 Hz–4 kHz; the whistle swells only between sentences.
"""
import json, os, sys
import numpy as np, soundfile as sf, soxr
LIB = os.environ['LIB']
sys.path.insert(0, LIB)
from core.audio import sampler as S
from core.audio.sfx import SR, bp, lp, hp, add, compress, limit, click, whoosh, t_

HERE = os.path.dirname(os.path.abspath(__file__))
TL = json.load(open(os.path.join(HERE, 'timeline.json'), encoding='utf-8'))
FILM = float(TL['end'])
EV = json.load(open(os.path.join(HERE, 'events.json')))['ev']
NF = int(FILM * SR)
rng = np.random.default_rng(5)
BEAT, BAR = 0.625, 2.5
SILENCES = [(17.4, 18.4), (32.8, 33.8)]


def glide(d, f0, f1, harm=(1.0, 0.25, 0.08)):
    n = int(d * SR); f = np.geomspace(f0, f1, n); ph = np.cumsum(f) / SR * 2 * np.pi
    return sum(a * np.sin(ph * (i + 1)) for i, a in enumerate(harm))


def fadeio(x, a=0.01, b=0.05):
    n = len(x); e = np.ones(n); ia, ib = max(1, int(a * SR)), max(1, int(b * SR))
    e[:ia] = np.linspace(0, 1, ia); e[-ib:] = np.minimum(e[-ib:], np.linspace(1, 0, ib)); return x * e


def whistle(d):
    """Steam jet through the lifted weight: a hiss band plus a wavering resonant tone, chopped by the weight's rattle (~11 Hz)."""
    n = int(d * SR); tt = np.arange(n) / SR
    jet = bp(rng.standard_normal(n), 1800, 6500) * 0.5
    f = 2900 * (1 + 0.012 * np.sin(2 * np.pi * 5.3 * tt) + 0.006 * rng.standard_normal(n).cumsum() / np.sqrt(n))
    tone = np.sin(np.cumsum(f) / SR * 2 * np.pi) * 0.35 + np.sin(np.cumsum(f * 1.5) / SR * 2 * np.pi) * 0.08
    chop = 0.7 + 0.3 * np.abs(np.sin(np.pi * 11 * tt))
    att = np.clip(tt / 0.06, 0, 1); rel = np.clip((d - tt) / 0.15, 0, 1)
    return (jet + tone) * chop * att * rel


# ---------------- foley ----------------
fol = np.zeros((NF, 2))
for e in EV:
    t, ty, d = e['t'], e['type'], e.get('d', 0.3)
    n = int(max(d, 0.05) * SR)
    if ty == 'whistle':
        add(fol, whistle(d) * 0.16, t, 1.0, 0.1)
        for k in range(int(d * 11)): add(fol, hp(click(pitch=2.2 + 0.3 * rng.random(), v=1), 2000) * 0.03, t + k / 11, 1.0, 0.1)
    elif ty == 'seat':        # the weight drops back onto the collar: metal click + low knock
        add(fol, click(pitch=0.9, v=1) * 0.10, t, 1.0, 0.1); add(fol, lp(click(pitch=0.35, v=1), 600) * 0.12, t, 1.0, 0)
    elif ty == 'type':        # text written on: light ticks
        for k in range(int(d / 0.1)): add(fol, hp(click(pitch=1.4 + 0.2 * rng.random(), v=1), 2500) * 0.022, t + k * 0.1, 1.0, -0.5 + 0.03 * k)
    elif ty == 'sweep':       # section plane: a narrow noise band sweeping (down when closing)
        x = rng.standard_normal(n); f0, f1 = (5200, 900) if e.get('close') else (900, 5200)
        fcs = np.geomspace(f0, f1, 8); pos = np.linspace(0, 7, n); y = np.zeros(n)
        for k, f in enumerate(fcs): y += bp(x, f * 0.85, f * 1.18) * np.clip(1 - np.abs(pos - k), 0, 1)
        add(fol, y * np.sin(np.linspace(0, np.pi, n)) ** 0.7 * 0.09, t, 1.0, 0.2)
    elif ty == 'tick':
        add(fol, hp(click(pitch=1.5 if e.get('accent') else 1.25, v=1), 1500) * (0.07 if e.get('accent') else 0.055), t, 1.0, 0.2)
    elif ty == 'steamup':     # steam starts rising: a thin rising tone
        add(fol, fadeio(glide(d, 440, 880, (1, .2)), 0.3, 0.4) * 0.018, t, 1.0, 0)
    elif ty in ('ratchet', 'climb'):   # scale drawn / marker climbing: fine ratchet ticks
        k = 0; step = 0.045 if ty == 'ratchet' else 0.07
        while k * step < d: add(fol, hp(click(pitch=1.7 + (0.4 * k * step / d if ty == 'climb' else 0), v=1), 3000) * 0.02, t + k * step, 1.0, 0.5); k += 1
    elif ty == 'zip':         # steam up the vent pipe
        x = glide(d, 520, 1560, (1.0, 0.3, 0.12)) * (0.4 + 0.6 * np.linspace(0, 1, n) ** 0.8)
        x = fadeio(x, 0.08, 0.05) + bp(rng.standard_normal(n), 2500, 6000) * 0.15 * np.linspace(0.3, 1, n)
        add(fol, x * 0.03, t, 1.0, 0)
        if e.get('swell'):
            y = lp(rng.standard_normal(n + int(0.6 * SR)), 1800); y *= np.sin(np.linspace(0, np.pi, len(y))) ** 2
            add(fol, y * 0.05, t, 1.0, 0)
    elif ty == 'block':       # pipe blocked: a dull stop
        add(fol, lp(click(pitch=0.3, v=1), 400) * 0.16, t, 1.0, 0.1)
    elif ty == 'drain':       # steam leaves the pipe: a falling tone
        add(fol, fadeio(glide(d, 990, 330, (1, .3, .1))) * 0.03, t, 1.0, 0.1)
    elif ty == 'hiss':        # safety valve releasing: a softer, wider hiss, no tone
        x = bp(rng.standard_normal(n), 1200, 7000); tt = np.arange(n) / SR
        add(fol, x * np.clip(tt / 0.2, 0, 1) * np.clip((d - tt) / 0.4, 0, 1) * 0.06, t, 1.0, -0.3)
# ambience: kitchen room tone throughout, a gentle boil from 12.9 s to the end
tt = np.arange(NF) / SR
room = lp(rng.standard_normal(NF), 400) * 0.006
boil = lp(rng.standard_normal(NF), 700) * 0.012 * np.clip((tt - 12.9) / 2.0, 0, 1)
for b in rng.uniform(12.9, FILM - 0.5, 260):   # bubbles: tiny low pops
    add(fol, lp(click(pitch=0.25 + 0.15 * rng.random(), v=1), 500) * 0.02 * min(1, (b - 12.9) / 2), b, 1.0, rng.uniform(-0.4, 0.4))
fol += np.stack([room + boil, room * 0.9 + boil], 1)

# ---------------- score: 96 bpm, whole-film time ----------------
ev = []
def bar(t0, ns, dens, vel=0.26, bass=True):
    root, hi = ns[0], ns[1:] + [ns[1] + 12]
    if bass:
        ev.append((t0, 'jazz_bass', root, 0.9, 0.5, -0.05, 0.85)); ev.append((t0 + 2 * BEAT, 'jazz_bass', root + 7, 0.6, 0.42, -0.05, 0.7))
    if dens == 1:
        for i in range(4): ev.append((t0 + i * BEAT, 'vibraphone_hard', hi[i % len(hi)], 0.5, vel, 0.25, 0.5))
    elif dens == 2:
        for i in range(8): ev.append((t0 + i * BEAT / 2, 'vibraphone_hard', hi[[0, 2, 1, 3, 0, 2, 3, 1][i] % len(hi)], 0.35, vel + 0.04 * (i % 2 == 0), 0.3 * (1 if i % 2 else -1), 0.45))
def harp(t0, ns, vel=0.42):
    for i, p in enumerate(ns): ev.append((t0 + i * 0.03, 'harp', p, 2.0, vel, -0.3 + i * 0.08, 0.6))
def glock(t0, p, v=0.3): ev.append((t0, 'glockenspiel', p, 1.0, v, 0.3, 0.35))
def pad(t0, d, ps, v=0.22):
    for p in ps: ev.append((t0, 'vibraphone_bowed', p, d, v, 0.0, 0.25))
Dm, Bb, F, C, Gm, A, D, G = [38, 62, 65, 69, 74], [46, 62, 65, 70, 74], [41, 60, 65, 69, 72], [48, 60, 64, 67, 72], [43, 62, 67, 70, 74], [45, 61, 64, 69, 73], [38, 62, 66, 69, 74], [43, 62, 67, 71, 74]
# A hook: glockenspiel sting on the whistle, sparse pulse under the title
glock(0.05, 86, 0.42); glock(0.3, 81, 0.3)
bar(1.25, Dm, 1, 0.22, bass=False); bar(3.75, Bb, 1, 0.23)
# B seal: harp sweep with the section plane, then eighths
harp(7.0, [50, 57, 62, 65, 69, 74]); bar(7.5, Dm, 2, 0.24); bar(10.0, Gm, 2, 0.24)
# C pressure builds: rising roots, glockenspiel climbs, then the first near-silence
bar(12.5, F, 2, 0.25); bar(15.0, C, 2, 0.27)
for i, p in enumerate([72, 74, 76, 77, 79]): glock(15.2 + i * 0.4, p, 0.14 + 0.03 * i)
pad(17.4, 1.4, [50, 57])
# D boiling point: steady, glockenspiel on 100 °C and a run up to 120 °C
bar(18.4, Bb, 1, 0.24); bar(20.9, F, 2, 0.24); bar(23.4, C, 1, 0.23); bar(25.9, Dm, 1, 0.22)
glock(19.7, 74, 0.3)
for i, p in enumerate([74, 76, 77, 79, 81]): glock(21.2 + i * 0.28, p, 0.16 + 0.03 * i)
glock(22.6, 86, 0.34)
# E vent pipe: thinner, bass and pad, notes on the two labels
for k in range(2): ev.append((27.8 + k * BAR, 'jazz_bass', 38 + 5 * k, 0.9, 0.42, -0.05, 0.8))
pad(27.8, 5.0, [62, 69], 0.18); glock(29.5, 79, 0.25); glock(31.4, 81, 0.25)
# second near-silence 32.8–34.2: one low bowed note; steam rises 34.2; the whistle lifts at 35.35 in D major
pad(32.8, 2.4, [38], 0.2)
harp(35.35, [50, 57, 62, 66, 69, 74, 78]); glock(35.35, 90, 0.38)
bar(35.6, D, 2, 0.26); bar(38.1, G, 2, 0.25)
# G the cycle and the safety valve
bar(40.6, A, 1, 0.24); bar(43.1, D, 2, 0.25); glock(43.3, 78, 0.25); glock(44.4, 86, 0.28)
for i, p in enumerate([81, 78, 74]): glock(46.5 + i * 0.2, p, 0.28 - 0.04 * i)
bar(45.6, Bb, 1, 0.22); glock(47.9, 86, 0.32); bar(48.1, A, 1, 0.22)
# H ending: route lights with a harp sweep, D major rings out
bar(50.6, G, 1, 0.2); harp(52.6, [50, 57, 62, 66, 69, 74, 78, 81]); bar(53.1, D, 1, 0.2, bass=True)
pad(53.1, 3.9, [62, 66, 69], 0.24); glock(56.2, 90, 0.28)
S.seed(3)
music = S.render(ev, dur=FILM, master=False)[:NF]
music = S.room(music, size=0.32, mix=0.16)
tick = hp(click(pitch=2.0, v=1), 4000) * 0.009
for k in range(int(FILM / (BEAT / 4))):
    t = k * BEAT / 4
    if t < 7.0 or t > 50.4 or any(a <= t < b for a, b in SILENCES): continue
    if not (35.35 < t < 41.0) and k % 2: continue
    add(music, tick * (1.0 if k % 4 == 0 else 0.5), t, 1.0, 0.5 if k % 2 else -0.5)
music *= np.clip((FILM - tt) / 1.0, 0, 1)[:, None] ** 1.2
music = np.stack([m - bp(m, 300, 4000) * 0.44 for m in music.T], 1)

# ---------------- narration ----------------
vo = np.zeros(NF)
for L in TL['lines']:
    x, sr = sf.read(os.path.join(HERE, 'voice', L['id'] + '.wav'))
    if x.ndim > 1: x = x.mean(1)
    x = soxr.resample(x, sr, SR); x = hp(x, 90); x = x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 0.08
    x = compress(x, thr=0.12, ratio=3.0)
    i0 = int(L['vo'] * SR); vo[i0:i0 + len(x)] += x[:NF - i0]
env = np.convolve(np.abs(vo), np.ones(int(0.15 * SR)) / int(0.15 * SR), 'same'); speaking = env > 0.01
sm = np.clip(np.convolve(speaking.astype(float), np.ones(int(0.3 * SR)) / int(0.3 * SR), 'same'), 0, 1)
bed = (music * 0.9 + fol * (1 - 0.45 * sm)[:, None]) * (1 - 0.37 * sm)[:, None]   # foley (the whistle) swells between sentences
rv = np.sqrt(np.mean(vo[speaking] ** 2)); rb = np.sqrt(np.mean(np.mean(bed[speaking] ** 2, 1)))
bed *= (rv / 10 ** (10 / 20)) / max(rb, 1e-9)
mix = bed + np.stack([vo, vo], 1) * 0.98
fo = int(0.4 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
mix = np.stack([limit(mix[:, 0]), limit(mix[:, 1])], 1)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR)
names = sorted({e[1] for e in ev})
open(os.path.join(HERE, 'out', 'instruments.txt'), 'w').write(str(S.credits(names)))
# check the mix: band balance (20–120 Hz vs the rest), and that the two near-silences really are quiet
def rms(x): return float(np.sqrt(np.mean(x ** 2)) + 1e-12)
m = mix.mean(1); low, rest = rms(lp(m, 120)), rms(hp(m, 120))
print(f'mix.wav {NF / SR:.2f}s · low/rest {20 * np.log10(low / rest):+.1f} dB · instruments: {", ".join(names)}')
for a, b in SILENCES: print(f'  near-silence {a}–{b}s: {20 * np.log10(rms(m[int(a * SR):int(b * SR)]) / rms(m)):+.1f} dB vs film')
