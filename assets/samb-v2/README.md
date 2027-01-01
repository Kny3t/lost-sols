# Sam-B v2 — Workshop transparent animation atlas
Exact approved centered-pin source. No redraw, mirror, rotation or geometry morph. Every cube frame has byte-identical 320×320 alpha channel and stable anchor; use WPF Stretch=Uniform.

## Runtime
Load each PNG as a row-major atlas, and crop each frame at:
x = (index % columns) * 320; y = (index / columns integer) * 320.
Frame width/height = 320. manifest.json is authoritative. BitmapImage.CacheOption=OnLoad, Freeze; cache current decoded atlas, or cropped current frames if memory constrained. All PNGs standard RGBA, unpremultiplied; WPF handles compositing. For loops select floor((elapsed % durationSeconds) / durationSeconds * frameCount); for one-shot use elapsed time and return to idle at duration. Static assets use frame 0. Avoid rendering every frame when window hidden; use idle frame if reduced motion is enabled.

Idle is warm ivory optical bar and gold pupil. Natural B2 idle blink approx 0.26s, independently every 3–5s, only when idle. Attention and success finite warm-gold pulses. Thinking uses M1 during actual work; responding uses M4 only while text presents; coy/M5 is an opt-in expression, never an automatic personality or inferred emotional signal. Error uses fixed red bar only; return idle when cleared. Reuse exact inward-facing original orientation, not horizontally mirrored. Do not claim local inference unless actual execution occurs.

Projector glow PNG is a transparent full-frame layer, centered precisely at normalized frame point (0.613266129, 0.134471718). Overlay at same layout bounds as sprite, fade its opacity independently, and compute the fan ray origin from those normalized coordinates under any resize/hover. No hologram, panel, beam, text, or artificial UI embedded anywhere. The app handles all of those. Cursor cycle 1.2 seconds.

QA was performed on packed atlas images: all frame alpha channels byte-identical; source SHA-256 recorded in manifest. QA contact sheet separate. Source motion reel archive supplies original equations/asset; build_assets.py preserved separately.
