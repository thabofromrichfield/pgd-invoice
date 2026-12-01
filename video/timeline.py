import json, re, wave, numpy as np
segs = json.load(open("vo/segs.json"))
src = open("render.js").read()
order = re.findall(r'\{type:"(intro|shot|paper|recap|outro)"(?:,id:"(\w+)")?,dur:([\d.]+)', src)
XF, GAP = 0.6, 0.3
durs, starts, voice_at = {}, [], []
t = 0.0
for typ, sid, dur in order:
    key = sid or typ
    d = segs[key]
    lead = 0.8 if typ == "intro" else 0.2
    if typ == "outro": nd = lead + d + 2.0
    else: nd = max(3.0, lead + d + XF + GAP)
    durs[key] = round(nd, 3)
    voice_at.append((key, t + lead))
    t = t + nd - XF
total = t + XF
json.dump({"durs": durs, "voice": voice_at, "total": total}, open("vo/timeline.json", "w"), indent=1)
print("TOTAL", round(total, 2))
# build the voice track
SR = 44100; vo = np.zeros(int(SR * (total + 1)))
for key, at in voice_at:
    w = wave.open(f"vo/seg_{key}.wav"); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
    i = int(at * SR); vo[i:i + len(x)] += x
vo = vo[: int(SR * total)]
pk = np.abs(vo).max(); vo = vo / pk * 0.89
np.save("vo/voice.npy", vo)
print({k: v for k, v in durs.items()})
