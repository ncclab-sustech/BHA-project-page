# Explainer video sources

Built with the paper-talk-pipeline stages: `slides.json` (single content source, validated with
`validate_slides.py`) → `build.py render` (HTML slides → 1920×1080 frames via headless Chrome)
→ `build.py tts` (Kokoro `af_heart`, speed 0.95) → `build.py assemble` (ffmpeg: per-slide
segments with a gentle push-in, concat, SRT/VTT from the real audio durations).

The published picture track comes from `build.py picture`: it keeps the recorded narration
(`audio/narration.m4a`), opens with a title card (paper title, authors, affiliations; held for
`TITLE_HOLD` seconds) and redraws every slide from a 3840×2160 render with a fractional crop box.
`assemble` used ffmpeg's `zoompan` for the push-in, which places the crop on whole pixels: the
picture stood still and then jumped two pixels about once a second. `picture` writes
`video/src/video/explainer.{mp4,srt,vtt}` and `poster.jpg`; copy them to `video/`.
`showreel.py` renders the hero montage from `assets/showcase`
(`python video/src/showreel.py assets/showcase video`): two loops with their posters, a 2560×1296
wall of 8 × 4 tiles for landscape viewports and a 920×1816 wall of 4 × 8 tiles for portrait ones.
Every tile lies completely inside the canvas and the hero shows the loop uncropped. Set `BHA_REPO`
to the site root.
