"""Light, royalty-free background track synthesised from scratch (C - G - Am - F, 92 BPM)."""
import numpy as np, sys, wave
SR = 44100
DUR = float(sys.argv[1]) if len(sys.argv) > 1 else 58.0
OUT = sys.argv[2] if len(sys.argv) > 2 else "/tmp/vid/music.wav"
BPM = 92; beat = 60 / BPM; bar = beat * 4
N = int(SR * (DUR + 3))
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)

def hz(m): return 440 * 2 ** ((m - 69) / 12)
def add(sig, start, pan=0.0, gain=1.0):
    i = int(start * SR); j = min(N, i + len(sig))
    if i >= N: return
    s = sig[: j - i] * gain
    L[i:j] += s * np.sqrt(0.5 * (1 - pan)); R[i:j] += s * np.sqrt(0.5 * (1 + pan))

def piano(m, dur, vel=1.0):
    t = np.arange(int(SR * dur)) / SR; f = hz(m)
    env = np.exp(-t * 3.2) * (1 - np.exp(-t * 400))
    tone = sum(a * np.sin(2 * np.pi * f * k * t + p) for k, a, p in [(1, 1, 0), (2, .45, .3), (3, .18, .7), (4, .08, 1.1)])
    return tone * env * vel * 0.22

def pad(ms, dur):
    t = np.arange(int(SR * dur)) / SR
    env = np.minimum(1, t / 0.9) * np.minimum(1, (dur - t) / 0.9).clip(0)
    sig = np.zeros_like(t)
    for m in ms:
        for det in (-0.08, 0.0, 0.08):
            f = hz(m + det)
            sig += np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    sig *= 0.5 + 0.5 * np.sin(2 * np.pi * 0.25 * t) * 0.3
    return sig * env * 0.028

def bass(m, dur):
    t = np.arange(int(SR * dur)) / SR
    env = np.minimum(1, t / 0.02) * np.exp(-t * 1.4)
    return (np.sin(2 * np.pi * hz(m) * t) + 0.2 * np.sin(2 * np.pi * 2 * hz(m) * t)) * env * 0.16

def shaker(dur=0.09, vel=1.0):
    n = int(SR * dur); t = np.arange(n) / SR
    x = rng.standard_normal(n); x = np.diff(np.concatenate([[0], x]))  # brighten
    return x * np.exp(-t * 55) * 0.035 * vel

def kick():
    t = np.arange(int(SR * 0.35)) / SR
    f = 50 + 70 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * 0.22

# C - G - Am - F  (root midi, chord tones)
prog = [(48, [60, 64, 67, 72]), (43, [59, 62, 67, 71]), (45, [60, 64, 69, 72]), (41, [60, 65, 69, 72])]
nbars = int(np.ceil(DUR / bar)) + 1
arp_pat = [0, 1, 2, 3, 2, 1, 2, 3]
melody = [76, None, 74, 72, None, 74, 76, None,  74, None, 71, 74, None, 71, 67, None,
          72, None, 76, 77, None, 76, 72, None,  72, None, 69, 72, None, 74, 72, None]
for b in range(nbars):
    t0 = b * bar; root, ch = prog[b % 4]
    section = 0 if b < 2 else (1 if b < 4 else 2)
    if b >= 8 and (b // 8) % 3 == 2: section = 1   # gentle breakdown for variety
    add(pad([m - 12 for m in ch[:3]], bar + 0.6), t0, 0, 1.0)
    for k in range(8):
        add(piano(ch[arp_pat[k]] + (12 if section == 2 and k % 4 == 3 else 0), beat * 1.6, 0.75 if k % 2 else 1.0), t0 + k * beat / 2, pan=-0.25 if k % 2 else 0.25)
    if section >= 1:
        add(bass(root, beat * 2), t0); add(bass(root, beat * 2), t0 + beat * 2, gain=0.8)
        for k in range(8): add(shaker(vel=1.0 if k % 2 else 0.55), t0 + k * beat / 2, pan=0.35)
    if section == 2:
        for k in (0, 2): add(kick(), t0 + k * beat, gain=0.8)
        for k in range(8):
            m = melody[(b % 4) * 8 + k]
            if m: add(piano(m + 12, beat * 1.8, 0.55), t0 + k * beat / 2, pan=0.1)

# Simple stereo reverb (feedback delays)
def reverb(x, delays, fb=0.45, mix=0.28):
    y = x.copy()
    for d in delays:
        n = int(SR * d); buf = np.zeros_like(x); buf[n:] = x[:-n] * fb
        for _ in range(3): buf[n:] += buf[:-n] * fb * 0.5
        y += buf * mix / len(delays)
    return y
L = reverb(L, [0.031, 0.047, 0.071, 0.113]); R = reverb(R, [0.037, 0.053, 0.079, 0.127])
L, R = L[: int(SR * DUR)], R[: int(SR * DUR)]
t = np.arange(len(L)) / SR
fade = np.minimum(1, t / 1.5) * np.minimum(1, (DUR - t) / 3.0).clip(0)
L *= fade; R *= fade
peak = max(np.abs(L).max(), np.abs(R).max()); L /= peak / 0.5; R /= peak / 0.5   # light background level
data = (np.stack([L, R], 1) * 32767).astype(np.int16)
with wave.open(OUT, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(data.tobytes())
print("wrote", OUT, round(DUR, 2), "s")
