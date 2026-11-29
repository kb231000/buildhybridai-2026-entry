# STATE.md — overnight build state

Updated: 2026-11-29, T+0 start (IST). Read this + tail of LOG.md after any context loss.

## Current phase
Phase 0 — start-up (T+0:00 to T+0:20)

## Next three actions
1. Firebase Route 1 check: `firebase projects:list`, confirm `nano-ea4b4` visible → cloud probe within first 10 min.
2. Fetch live rules page, confirm deadline + criteria vs Section 2.1.
3. Dedicated Chrome profile → start on-device model download early (disk is tight: 31 GB free).

## Open blockers
- **HOSTING=cli-blocked** (decided T+0:05). `nano-ea4b4` not in `firebase projects:list` → other Google account. No deploy attempts. Video recorded from localhost. Morning step: `firebase login:add` (owning account) → `firebase deploy --only hosting` (firebase.json/.firebaserc prepared by us).
- **No phone attached** (`adb devices` empty at T+0). ANDROID_TRACK=auto → default OFF unless a real on-device result by T+2:00. Re-check adb at Phase 1 end.
- Cloud probe may fail until console steps (AI Logic wizard, App Check debug token registration) are done. `.env.local` pre-provisioned (Route 1) — poll every 2 min until passes.

## Last good tag
`none yet` — first tag after Phase 1 walking skeleton.

## Key facts
- Workspace: `C:\files\fire`. Git repo initialized, keep-awake running (bg task exec_1cf1bc7c).
- `.env.local` in root (gitignored): project `nano-ea4b4`, debug token A7A78EFC-...
- Disk free C:: 31 GB (watch: Chrome model needs 22 GB; keep ≥25 GB).
- Time budget: 10 h from T+0. Hard deadline 30 Nov 2026 22:00 UTC.
