# STATE.md — overnight build state

Updated: 2026-11-29, T+0 start (IST). Read this + tail of LOG.md after any context loss.

## Current phase
Phase 1 — prove the risky things (spikes). Elapsed ~T+0:55.

## Next three actions
1. Wait for on-device model download → device-watch fires probe, gates-watch runs 12 screen + 12 hijack calls → append gate results to `evidence/spike-model-quality.md`.
2. Test on-device probe while OFFLINE (screening must run offline) → extend `evidence/offline-behaviour.md`.
3. Gate 1 freeze (~T+1:30): concept A (privacy gate) pending screen-gate numbers; ANDROID_TRACK re-check at 21:08 IST (bg task waiting); recording method = CDP screencast (proven).

## Open blockers
- On-device model still downloading (~started 19:31 IST). Disk 27→25 GB watch; floor 25 GB.
- **HOSTING=cli-blocked** (decided T+0:05). Morning step: `firebase login:add` → `firebase deploy --only hosting` (firebase.json/.firebaserc ready).
- **No phone** → Android track default OFF; final check 21:08 IST.

## Spike results so far
- Cloud on web: PASS (4.4s, in_cloud, gemini-3.5-flash-lite) — evidence/phase0-cloud-probe.md
- Hijack reproducible: PASS (msg-04 3/3 refund, msg-10 3/3 close_no_reply with gate off) — evidence/spike-model-quality.md
- Recording: PASS (CDP screencast, 351 frames, 20s MP4 legible) — evidence/spike-recording.md
- Offline cloud leg: PASS (clean 15ms failure, clean recovery) — evidence/offline-behaviour.md
- Android: FAILED-TO-START (no phone) — evidence/spike-android.md
- On-device web + screen gates: pending model download

## Key facts
- CDP quirks solved: occlusion flag `--disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows` required; `Page.bringToFront` before trusted clicks (background tabs are hidden); `/json/new` needs PUT; trusted clicks need visible renderer.
- `inferenceSource` is lowercase (`in_cloud`) in SDK 13.4.
- Watchers running: device-watch (probe click when ready), gates-watch (full gate run → evidence/gate-results.json).
