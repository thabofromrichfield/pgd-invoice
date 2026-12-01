import subprocess, json, wave, numpy as np, imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe()
# (clip, [split points in seconds]) -> scene ids in order
plan = [("01",[4.5],["intro","dashboard"]),("02",[7.05],["donut","bars"]),("03",[8.85],["invoices","overdue"]),
        ("04",[],["bulk"]),("05",[],["editor"]),("06",[],["followup"]),("07",[],["paper"]),
        ("08",[3.36,7.5],["customers","products","payments"]),("09",[3.97],["reports","settings"]),("10",[3.45],["recap","outro"])]
segs = {}
for clip, cuts, ids in plan:
    src = f"vo/{clip}.wav"
    edges = [0] + cuts + [None]
    for k, sid in enumerate(ids):
        a, b = edges[k], edges[k+1]
        out = f"vo/seg_{sid}.wav"
        trim = ["-ss", str(a)] + (["-to", str(b)] if b else [])
        af = ("silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.03,"
              "silenceremove=stop_periods=-1:stop_duration=0.22:stop_threshold=-34dB:stop_silence=0.2,"
              "areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,areverse,"
              "atempo=1.08,aresample=44100,aformat=sample_fmts=s16:channel_layouts=mono")
        subprocess.run([FF, "-y", "-loglevel", "error", *trim, "-i", src, "-af", af, out], check=True)
        w = wave.open(out); segs[sid] = w.getnframes() / w.getframerate()
json.dump(segs, open("vo/segs.json", "w"), indent=1)
for k, v in segs.items(): print(f"{k:10s} {v:5.2f}s")
print("total speech", round(sum(segs.values()), 1))
