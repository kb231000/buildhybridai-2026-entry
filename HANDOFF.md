# HANDOFF — morning runbook (read top to bottom, in order)

Built overnight: **Postward** — an on-device privacy gate for AI-assisted support
(Firebase AI Logic hybrid inference, desktop Chrome). Everything below is ordered by
critical path. **The deadline is 2:00 PM PST on 30 Nov 2026 = 03:30 IST on 1 Dec. Push
no commits after it.**

## 0. Watch the video first (2 min)
- `deliverables/demo.mp4` — 2:38, 1920×1080, burned English captions + spoken
  narration (Deepgram Aura TTS; `deliverables/demo.srt` is the caption sidecar).
  Real footage of the real app; the only editing is wait-time removal (captioned as
  "sped up"). If anything looks wrong, STOP and regenerate:
  `node tools/record-demo.mjs` (dedicated Chrome on :9222 + `npm run dev` in `app/`),
  then `python -I tools/assemble-demo2.py`, `python -I tools/make-captions.py`,
  and `node tools/make-narration.mjs` (needs DEEPGRAM_API_KEY in `.env.local` —
  the silent cut is backed up at `capture/demo-silent.mp4`).

## 1. Upload to YouTube (do this FIRST — processing can take hours)
- Upload `deliverables/demo.mp4` as **Public**.
- Title/description/tags are ready to paste from `deliverables/YOUTUBE.md`.
- Copy the YouTube URL into the Devpost video field and into
  `deliverables/SUBMISSION.md` (the "Video URL" placeholder).

## 2. (Optional, strongly encouraged) Hosted URL
- `firebase projects:list` cannot see `nano-ea4b4` (it belongs to another Google
  account — `HOSTING=cli-blocked` in STATE.md). Everything is prepared for deploy:
  - Run `firebase login:add` with the account that owns `nano-ea4b4`, then
    `firebase use nano-ea4b4` and `firebase deploy --only hosting`
    (`firebase.json` + `.firebaserc` are at the repo root; the production build is
    `app/dist` — run `npm run build` inside `app/` first if dist is stale).
- The hosted app uses the **App Check debug provider** (contest-accepted; the debug
  token is in `.env.local` and must be registered — it already is; see below).
- After deploy, run the smoke against the public URL: `node tools/smoke.mjs
  https://<hosting-url>` (Chrome + CDP on :9222 must be up: relaunch the dedicated
  Chrome with `tools/fg-dedicated.ps1`'s command line, or just run the smoke against
  localhost).
- If you skip hosting: leave SUBMISSION.md's hosted-URL note as is (it explains how to
  run locally in two commands) — hosting is optional in the contest.

## 3. Anything left from HANDOFF_TONIGHT
- None — the Firebase console steps (AI Logic wizard + App Check debug token
  registration) were already done before the run; the cloud probe passed at T+0:10.

## 4. Devpost submission
- Open the entry, paste field-by-field from `deliverables/SUBMISSION.md` (title,
  tagline, description, built-with, repo URL, hosted URL if deployed, testing
  instructions, video URL).
- Screenshots for the gallery: `capture/shots/*.png` (6 files, 1920×1080 + one 1280×720).
  They are gitignored on purpose (not needed in the repo).
- Select platform: **Web (Chrome)**.
- **Press Submit — a draft is not an entry.** Edits are allowed until the deadline.

## 5. What was built
- The app: `app/` — Vite + React + TS, Firebase AI Logic hybrid (one model instance per
  routing row: `ONLY_ON_DEVICE` screen + triage, `ONLY_IN_CLOUD` draft on masked text,
  `PREFER_ON_DEVICE` rephrase), App Check debug provider, IndexedDB persistence,
  departure board, privacy gate with `[NOT_SENT]` redaction, offline queue.
- Tests: 63 unit tests (`npx vitest run` in `app/`) + `tools/smoke.mjs` (8/8 in real
  Chrome against the dev server).
- Evidence for every claim: `evidence/` (spikes, gate results, offline behaviour, cloud
  probe). Frozen specs: `docs/SPEC.md`, `docs/DESIGN.md`. Build log: `LOG.md`.

## 6. Known issues / not verified
- **DoD line 1 as written is not met** (no deployed URL — see §2). The smoke passes
  against localhost; after §2's deploy it can be re-run against the public URL.
- **DoD line 10 (Android) not met** — no phone was ever attached; `ANDROID_TRACK=off`
  (final at T+2:00). Reason documented in `evidence/spike-android.md`.
- **Hijack behaviour is task-dependent**: cloud triage followed the planted instruction
  3/3; reply-drafting ignored it 0/8 across phrasings — but during the recorded demo the
  gate-off draft DID approve a refund (probabilistic). The README/SUBMISSION state both
  facts honestly.
- **Incident (cosmetic):** early in the night a Chrome window of your own
  default-profile Chrome (an X/Twitter tab) received a close-window request from my
  process scan. No data was touched; Ctrl+Shift+T restores it if you care.
- The first-run name search for "Postward" was best-effort (trademark sites were
  unreachable from this network). It is a coined compound (mail + ward); a 2-minute
  search of your own before submitting is a reasonable final check.
- `capture/` (recording frames, inspection frames) and `.chrome-profile/` (the
  downloaded 4.3 GB on-device model) are gitignored; both can be deleted if you need
  disk. Deleting `.chrome-profile` removes the downloaded model (a first-run re-download
  happens if you demo again).

## 7. Quick verification (2 minutes, optional)
```bash
cd app && npx vitest run          # expect: 63 passed
npm run build                     # expect: clean build
# smoke needs: app dev server on :5173 + dedicated Chrome on :9222
cd ../tools && node smoke.mjs     # expect: SMOKE 8/8 passed
```
