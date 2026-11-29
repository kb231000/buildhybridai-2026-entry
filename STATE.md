# STATE.md — overnight build state

Updated: 2026-11-29, T+0 start (IST). Read this + tail of LOG.md after any context loss.

## Current phase
Phase 3 — build (walking skeleton DONE + VERIFIED, tag good-03, ~T+3:20). Elapsed ~T+3:20 of 10:00.

## Next three actions
1. Phase 3 remaining: history/settings polish per T+5:00/T+6:00 milestones (departure board and offline already verified; check history + first-run banner + settings render correctly).
2. Production build served locally (`vite preview` or dist) as the smoke target — stands in for the blocked hosting deploy.
3. Phase 4 harden at ~T+5:00: three reviewers (routing/failure states, UI coherence+a11y, secrets), fix high/medium.

## Open blockers
- **HOSTING=cli-blocked** — deploys impossible this run; localhost is the demo+smoke target. Morning step: `firebase login:add` → `firebase deploy --only hosting` (firebase.json/.firebaserc ready, app builds clean).
- ANDROID_TRACK=OFF final (T+2:00 deadline passed, no phone).

## Key facts
- Tag good-03: smoke 8/8 (screen on_device 19.7s, draft in_cloud 3.0s, board counters, offline queue+auto-retry, gate-off raw-sent, restore-no-leak).
- 62 unit tests green, tsc clean, `vite build` clean (dist ready).
- Chrome dedicated profile has the model DOWNLOADED (available; steady 0.5-0.8s short calls).
