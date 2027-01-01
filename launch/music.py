"""The sound of the film, made from nothing but sums. python3 launch/music.py out.wav  (needs numpy)"""
import sys, wave
import numpy as np
SR, BEAT, DUR = 48000, 0.5, 46.0
N = int(SR * DUR); rng = np.random.default_rng(7)
drums, music, fx = (np.zeros((N + SR * 4, 2)) for _ in range(3))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
T = lambda d: np.arange(int(SR * d)) / SR

def put(bus, x, beat, vol=1.0, pan=0.0):
    i = int(beat * BEAT * SR)
    if i >= N: return
    x = x if x.ndim == 2 else np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.2
    x = x[:len(bus) - i]; bus[i:i + len(x)] += x * vol
def band(x, lo=0, hi=SR / 2, soft=0.25):
    f = np.fft.rfftfreq(len(x), 1 / SR); g = 1 / (1 + (f / hi) ** 6)
    if lo: g *= 1 - 1 / (1 + (f / lo) ** 4)
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))
noise = lambda d: rng.uniform(-1, 1, int(SR * d))
def saw(f, d, cut, seed=0):
    """A band-limited saw: harmonics up to a falling cut-off, so it sounds filtered."""
    t = T(d); out = np.zeros_like(t)
    for k in range(1, int(min(9000, cut * 3) / f) + 1): out += np.sin(2 * np.pi * f * k * t + seed * k) / k / (1 + (f * k / cut) ** 3)
    return out * 0.6
def edge(x, a=0.004, r=0.03):
    n, m = int(a * SR), int(r * SR); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x

def kick():
    t = T(0.34); return np.tanh(1.9 * np.sin(2 * np.pi * (47 * t + 105 * 0.045 * (1 - np.exp(-t / 0.045)))) * np.exp(-t / 0.13)) + band(noise(0.34), 2500) * np.exp(-t / 0.003) * 0.35
def clap():
    t = T(0.24); e = sum(np.exp(-np.maximum(t - o, 0) / 0.011) * (t >= o) for o in (0, 0.011, 0.022)) * 0.5 + np.exp(-t / 0.075) * 0.55
    return band(noise(0.24), 900, 7500) * e
def hat(d=0.035): x = T(0.16); return band(noise(0.16), 7500) * np.exp(-x / d)
def click(k): t = T(0.05); return band(noise(0.05), 1500 + 900 * (k % 3), 7000) * np.exp(-t / 0.005) + np.sin(2 * np.pi * (190 + 25 * (k % 4)) * t) * np.exp(-t / 0.01) * 0.35
def whoosh(d=0.45):
    t = T(d); e = np.sin(np.pi * np.minimum(t / d, 1)) ** 2; x = noise(d); return (band(x, 300, 1800) * (1 - t / d) + band(x, 1500, 7000) * t / d) * e
def riser(beats):
    d = beats * BEAT; t = T(d); u = t / d
    return band(noise(d), 1200, 9000) * u ** 2.5 * 0.5 + np.sin(2 * np.pi * np.cumsum(160 * 2 ** (u * 2.2)) / SR) * u ** 2 * 0.16
def impact():
    t = T(1.8); return np.tanh(1.6 * np.sin(2 * np.pi * (34 * t + 60 * 0.12 * (1 - np.exp(-t / 0.12)))) * np.exp(-t / 0.5)) + band(noise(1.8), 200, 6000) * np.exp(-t / 0.22) * 0.4
def bell(m, d=1.2): t = T(d); return edge(sum(np.sin(2 * np.pi * hz(m) * r * t) * np.exp(-t / (d * q)) * g for r, q, g in ((1, .3, 1), (2.01, .18, .4), (3.9, .07, .25))) * 0.5)
def pluck(m, d=0.34, cut=2600): t = T(d); return edge(saw(hz(m), d, cut) * np.exp(-t / 0.09))
def chord(notes, d, cut, hold):
    t = T(d); e = np.exp(-t / hold); out = []
    for s in (-1, 1): out.append(edge(sum(saw(hz(n + s * 0.06), d, cut, i + s) + saw(hz(n - s * 0.1), d, cut, i * 2 + s) for i, n in enumerate(notes)) * e / len(notes)))
    return np.stack(out, 1)

CHORDS = [[53, 60, 63, 68], [49, 56, 60, 65], [56, 60, 63, 67], [51, 58, 62, 67]]; ROOTS = [29, 25, 32, 27]      # Fm7  Db  Ab  Eb, one bar each
on = lambda b, *spans: any(a <= b < z for a, z in spans)
GROOVE = ((8, 35), (58, 73)); EDIT = ((36, 49.5), (50, 57.5))
K, C, kicks = kick(), clap(), []
for q in range(0, 92 * 4):                                            # sixteenth notes
    b = q / 4; bar = int(b // 4); ch, root = CHORDS[bar % 4], ROOTS[bar % 4]
    full = on(b, *GROOVE)
    if b % 1 == 0 and (full or on(b, (38, 49), (54, 57))): put(drums, K, b, 0.85); kicks.append(b)
    if full and b % 2 == 1: put(drums, C, b, 0.5)
    if full and b % 1 == 0.5: put(drums, hat(0.05), b, 0.34, 0.2)
    if on(b, (20, 35), (64, 73)): put(drums, hat(0.018), b, 0.14 + 0.05 * (q % 2), -0.3)
    if on(b, *EDIT) and b % 1 == 0.5: put(drums, hat(0.02), b, 0.2, 0.25)
    if full and b % 1 != 0: put(music, edge(saw(hz(root + (12 if b % 1 == 0.75 else 0)), 0.14, 520)), b, 0.62)
    if on(b, *EDIT, (66, 73)) and b % 1 == 0.5: put(music, edge(saw(hz(root + 12), 0.24, 380)), b, 0.5)
    if full and b % 4 in (0, 0.75, 1.5, 2.75): put(music, chord([n + 12 for n in ch], 0.5, 2300, 0.13), b, 0.42)
    if on(b, (28, 35), (36, 49.5), (50, 57.5), (58, 73.5), (82, 89)):
        note = (ch + [ch[1] + 12, ch[2] + 12])[[0, 2, 4, 1, 3, 5, 2, 4][q % 8]] + 12
        put(music, pluck(note, cut=1500 + 1800 * (b % 8) / 8), b, 0.3 * (1 if b < 86 else (89 - b) / 3), 0.5 * (-1) ** q)
for bar in (7, 8, 9, 10, 11, 12, 13):                                 # long chords under the wall, the edits and the AI
    put(music, chord([n + 12 for n in CHORDS[bar % 4]], 2.0, 900, 3), bar * 4, 0.2)
put(music, chord([29, 36, 41, 48], 4.0, 260, 9), 0, 0.28)
# hits
for b in (8, 28, 36, 50, 58, 82): put(fx, impact(), b, 0.62)
for n, b in enumerate((74, 76, 78, 80)):
    put(drums, K, b, 0.95); kicks.append(b); put(fx, impact(), b, 0.45); put(music, chord([m + 12 for m in CHORDS[(n + 1) % 4]] + [ROOTS[(n + 1) % 4] + 12], 1.0, 3200, 0.28), b, 0.75)
    for k in (1, 1.5, 1.75): put(drums, C if k > 1 else K, b + k, 0.3)
put(music, chord([29, 41, 53, 60, 65, 68, 72, 79], 5.0, 2400, 1.5), 82, 1.0)
for i, m in enumerate((77, 80, 84, 89)): put(music, bell(m, 2.4), 83.5 + i * 0.5, 0.14, (-1) ** i * 0.4)
for a, n in ((4, 4), (33, 3), (54, 4), (71, 3)): put(fx, riser(n), a, 0.5)
# what the hand does
for i, b in enumerate(np.linspace(1, 5, 42)): put(fx, click(i * 7 % 11), b, 0.42, 0.2 * np.sin(i))
for i, b in enumerate((38.6, 38.9, 39.05, 39.2)): put(fx, click(i), b, 0.6)
for i, b in enumerate(np.linspace(64.7, 69.3, 46)): put(fx, click(i * 5 % 7), b, 0.28)
for i, b in enumerate(np.linspace(51.3, 52.4, 22)): put(fx, click(i * 5 % 7), b, 0.34)
for i, b in enumerate(np.linspace(85, 87, 26)): put(fx, click(i * 3 % 7), b, 0.25)
for i, b in enumerate(np.linspace(29, 30.3, 18)): put(fx, click(i), b, 0.3)
for b in (53.9, 63.6, 64.5, 70.4): put(fx, click(1), b, 0.9); put(fx, click(4), b + 0.14, 0.5)
for b in (11.6, 13.6, 15.6, 17.6, 19.6, 27.5, 40.6, 42.6, 44.6, 46.6, 49.3, 53.7, 57.3, 61, 73.4, 81.5): put(fx, whoosh(), b, 0.5, 0.3)
for i, m in enumerate((77, 84)): put(fx, bell(m), 72 + i * 0.25, 0.32); put(fx, bell(m + 3), 50.7 + i * 0.2, 0.14)
# the kick pushes the music down for a moment
duck = np.ones(len(music)); dip = 1 - 0.72 * np.exp(-T(0.45) / 0.11)
for b in kicks: i = int(b * BEAT * SR); duck[i:i + len(dip)] = np.minimum(duck[i:i + len(dip)], dip[:len(duck) - i])
music *= duck[:, None]
# a small room
ir = np.stack([band(noise(1.1), 300, 6500) * np.exp(-T(1.1) / 0.28) for _ in (0, 1)], 1); size = 1 << int(np.ceil(np.log2(len(music) + len(ir))))
send = music * 0.6 + fx * 0.3 + drums * 0.05
wet = np.stack([np.fft.irfft(np.fft.rfft(send[:, c], size) * np.fft.rfft(ir[:, c], size), size)[:len(music)] for c in (0, 1)], 1)
mix = drums * 0.9 + music * 0.95 + fx * 0.7 + wet * 0.03
mix = mix[:N]; mix = np.tanh(mix / np.percentile(np.abs(mix), 99.7) * 0.95)
tail = int(SR * 1.2); mix[-tail:] *= np.linspace(1, 0, tail)[:, None] ** 1.5
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix / np.abs(mix).max() * 0.92 * 32767).astype('<i2').tobytes())
