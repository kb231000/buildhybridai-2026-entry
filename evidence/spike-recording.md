# Spike: Recording (Phase 1)

Method: CDP `Page.startScreencast` on the dedicated Chrome instance (real Chrome 158,
dedicated profile, launched with `--disable-features=CalculateNativeWinOcclusion
--disable-backgrounding-occluded-windows`). Frames are JPEGs on paint; assembled with
ffmpeg concat by timestamp into H.264 yuv420p +faststart.

## Result — PASS

- `capture/spike-rec3.mp4`: 20.07 s, 2.4 MB, 351 frames captured (~17.5 fps during activity).
- ffprobe: `duration=20.066667`, `size=2414443`.
- Frames inspected by a vision agent: three frames at 1920×1080 are real rendered pages,
  button labels and log lines legible (e.g. "2. initializeDeviceModel()",
  "probe page loaded, firebase initialised"), no black/blank frames.

## Gotchas learned (drive the demo-recording method)

1. **Occlusion kills frames.** With Chrome's native window occlusion active, an
   occluded/minimized window reports `visibilityState=hidden`, drops CDP input, and emits
   zero screencast frames. Fixed by relaunch flags above; window also kept foregrounded.
2. **Input events need a visible window.** Trusted clicks (needed for the Prompt API user
   activation) only land when the renderer is visible. Foreground via Win32
   `SetForegroundWindow` before driving.
3. **Frames come on paint.** A static page emits few frames; drive repaints (UI updates,
   jitter) during capture — 351 frames over 20 s when active.
4. Frame timing: `capture/spike-rec3/timestamps.json` holds per-frame CDP timestamps;
   ffmpeg `-f concat` + `fps=30` normalises to CFR.

Decision proposal for Gate 1: record via CDP screencast in the dedicated Chrome (tab-level
capture, no desktop lock risk), assemble with ffmpeg at 1920×1080/30 fps.
