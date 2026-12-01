# Product tour video

`media/pgd-invoicing-tour.mp4` — 57.5 s, 1920×1080, 30 fps, H.264 + AAC. Background music is synthesised from scratch by `music.py` (royalty-free).

Rebuild (needs `puppeteer-core @sparticuz/chromium tailwindcss@3 @fontsource/inter`, `numpy imageio-ffmpeg`, app served on :8000):
1. `node capture.js` — screenshots each scene from the real app, using sample data injected into the recording browser only
2. `node render.js` — animates captions, cursor, zoom and transitions, then encodes frames to `silent.mp4`
3. `python3 music.py 57.5 music.wav` then mux with ffmpeg
