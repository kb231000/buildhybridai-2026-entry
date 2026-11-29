# STATE.md — final state

**Run complete.** All phases done; repo public; deliverables in place. Read HANDOFF.md
for the morning runbook (ordered by critical path). DoD audit is at the bottom.

## Current phase
Phase 6 — complete. Tag `submission-candidate` pushed.

## Final facts
- **Repo (public):** https://github.com/kb231000/buildhybridai-2026-entry — Apache-2.0
  detected in the About panel; scans clean (no keys/tokens/PII; `.env.local` never committed).
- **Video:** `deliverables/demo.mp4` — 2:38.5, 1920×1080@30 H.264 yuv420p faststart,
  5.7 MB, burned English captions + `deliverables/demo.srt`. Real footage; waits removed
  (captioned). Diagram ("screen on device → reason in cloud → restore locally") on screen
  at 11–16.5s.
- **Tests:** 65 unit tests green; smoke 8/8 in real Chrome (dev server), re-verified after the stretch feature (rawValueWarning — on-device check that the cloud draft used only masked context).
- **App:** `app/` (Vite+React+TS, firebase 13.4). Production build clean.
- **HOSTING=cli-blocked** — morning deploy step in HANDOFF.md §2 (firebase.json/.firebaserc ready).
- **ANDROID_TRACK=off** (no phone ever attached; final at T+2:00).

## DoD audit (Section 7 of the brief)
| # | Line | Status | Evidence |
|---|---|---|---|
| 1 | Loads from public URL; all calls via Firebase AI Logic; both badges shown | **partially met** — no deployed URL (CLI can't see the project); smoke 8/8 passes against localhost; badges verified in smoke + video | `tools/smoke.mjs` output in LOG.md; `evidence/phase0-cloud-probe.md` |
| 2 | Free-tier models only; no billing | met | `gemini-3.5-flash-lite` in code; "billing not required" in fetched models doc (`docs/fetched/models.md.txt`); no billing anywhere |
| 3 | Public repo, LICENSE, no secrets/PII | met | repo PUBLIC, Apache-2.0 detected; scans clean (final re-scan in LOG.md) |
| 4 | demo.mp4 ≤3:00, real footage, captions, handoff in first 30s | met | ffprobe: 158.53s; captions burned; diagram caption 11–16.5s; real app footage |
| 5 | SUBMISSION.md, YOUTUBE.md, screenshots, HANDOFF.md complete | met | `deliverables/SUBMISSION.md`, `deliverables/YOUTUBE.md`, `capture/shots/*.png` (6), HANDOFF.md |
| 6 | English README a stranger can follow | met | `README.md` (quick start, architecture, limits, disclosures) |
| 7 | Unit tests + smoke pass | met | 65/65; smoke 8/8 (dev server, re-verified after stretch) |
| 8 | Paragraph per judging criterion, claims tied to evidence | met | SUBMISSION.md judging-criterion paragraphs (links to evidence files) |
| 9 | STATE.md + LOG.md reflect final state | met | this file + LOG.md (append-only) |
| 10 | Android track evidence + phone footage | **not met** — no phone ever attached; cut first per §4.5 | `evidence/spike-android.md` |

## Key learnings recorded (for future runs)
- CDP on Chrome: occlusion flags + `Page.bringToFront` + trusted clicks need a visible
  renderer; `/json/new` needs PUT; `inferenceSource` is lowercase in SDK 13.4;
  `initializeAppCheck` requires a provider object even in debug mode.
- Screen-model inputs: `onDeviceParams.promptOptions.responseConstraint` works for nested
  schemas; the on-device session must be kept warm (first call ~25s setup).
- The prompt trust boundary (`assertNoRawValues`) caught a real multi-occurrence masking
  bug — keep it forever.
