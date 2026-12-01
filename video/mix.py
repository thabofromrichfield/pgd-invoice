import numpy as np, wave
SR=44100
w=wave.open("music_vo.wav"); m=np.frombuffer(w.readframes(w.getnframes()),np.int16).reshape(-1,2).astype(float)/32768
v=np.load("vo/voice.npy"); n=min(len(m),len(v)); m=m[:n]; v=v[:n]
# voice activity envelope -> smooth ducking (fast attack, slow release)
win=int(SR*0.02); e=np.sqrt(np.convolve(v**2,np.ones(win)/win,mode="same")); act=(e>0.02).astype(float)
env=np.zeros(n); a=1-np.exp(-1/(SR*0.08)); r=1-np.exp(-1/(SR*0.45)); g=0.0
# hold: keep ducked through short pauses between words
hold=int(SR*0.35); last=-hold
for i in range(0,n,64):
    if act[i:i+64].any(): last=i
    tgt=1.0 if i-last<hold else 0.0
    g+= (tgt-g)*(1-(1-(a if tgt>g else r))**64); env[i:i+64]=g
duck=1-0.76*env               # music drops to ~24% under speech
out=m*duck[:,None]*0.95 + np.stack([v,v],1)*0.92
pk=np.abs(out).max(); out=out/pk*0.97 if pk>0.97 else out
print("peak",round(np.abs(out).max(),3),"rms dB",round(20*np.log10(np.sqrt((out**2).mean())),1),"music-under-voice ratio dB", round(20*np.log10(np.sqrt((m[env>0.9]**2).mean())*0.24/np.sqrt((v[env>0.9]**2).mean())),1))
with wave.open("mix_vo.wav","wb") as o: o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((out*32767).astype(np.int16).tobytes())
