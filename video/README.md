# Product tour video

`media/pgd-invoicing-tour.mp4` — 1:42, 1920×1080, 30 fps, H.264 + AAC, with narrated voiceover (script in `narration.md`) and background music that ducks under the voice. Music is synthesised from scratch by `music.py` (royalty-free). Audio mastered to -16 LUFS.

Rebuild (needs `puppeteer-core @sparticuz/chromium tailwindcss@3 @fontsource/inter`, `numpy imageio-ffmpeg`, app served on :8000):
1. `node capture.js` — screenshots each scene from the real app, using sample data injected into the recording browser only
2. `node render.js` — animates captions, cursor, zoom and transitions, then encodes frames to `silent.mp4`
3. `python3 music.py 57.5 music.wav` then mux with ffmpeg
4. Voiceover: `vo_prep.py` splits the narration clips per scene and tightens pauses, `timeline.py` stretches scene durations to fit the narration, then render with `TIMELINE=vo/timeline.json OUTV=silent_vo.mp4 node render.js`, and `mix.py` ducks the music under the voice.
