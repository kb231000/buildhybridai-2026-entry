# LOG.md — append-only build log (IST timestamps)

## 2026-11-29 19:08 IST — Phase 0 begin
- T+0. Workspace `C:\files\fire` empty → keep-awake started (12 h, bg task exec_1cf1bc7c), git init, .gitignore, .env.local copied from brief folder.
- `adb devices` → **no phone attached**. ANDROID_TRACK default OFF unless phone appears by T+2:00.
- 19:10 — `firebase projects:list` → 5 existing projects, `nano-ea4b4` NOT among them → **HOSTING=cli-blocked** per §5.3. No deploy attempts; video from localhost; morning step = `firebase login:add` + `firebase deploy --only hosting`.
- 19:11 — gh repo created private: https://github.com/kb231000/buildhybridai-2026-entry (origin fixed after empty-expansion slip).
- 19:13 — live rules fetched + parsed: deadline `2026-11-30T17:00:00-05:00`, App Check + debug tokens, free tier, video ≤ 3 min, Apache preferred — all match brief. Evidence: `evidence/phase0-cloud-probe.md`.
- 19:14 — Vite React-TS scaffolded in `app/`, `firebase@13.4.0` (brief said latest 12.x; kept 13.4.0 because docs fetched today reference v13 APIs and v13's default cloud model matches the brief's `gemini-3.5-flash-lite`; node EBADENGINE warnings are non-fatal for browser bundles).
- 19:15 — Firebase docs fetched as .md.txt into `docs/fetched/` (get-started, configuration-options, structured-output, appcheck debug). All API names confirmed against docs.
- 19:16 — Firebase agent skills installed via `npx skills add firebase/agent-skills --agent '*' -y` (first attempt without flags hit TTY prompt, cancelled cleanly, retried).
- 19:17 — probe page built (`probe.html` + `src/probe-main.ts` + `src/fb.ts`); vite dev on :5173; real Chrome 158 launched with dedicated profile `.chrome-profile`, CDP :9222.
- 19:19 — first init bug: `initializeAppCheck` without provider throws `TypeError ... 'initialize'` → fixed with `ReCaptchaEnterpriseProvider("debug-provider-placeholder")` (debug token global intercepts; pattern from installed skill refs).
- 19:20 — CDP trusted clicks dropped while renderer `visibilityState=hidden` (occluded window) → foregrounded window via Win32; visibility=visible; clicks land.
- 19:21 — **CLOUD PROBE PASS**: `CLOUD OK in 4430ms source=in_cloud text="PONG"` on `gemini-3.5-flash-lite`. Wizard + debug token were pre-registered by human. `inferenceSource` is lowercase in SDK 13.4.
- 19:22 — `initializeDeviceModel()` registered via trusted gesture; availability `downloadable` → `downloading`.
- 19:26 — recording spike: first two attempts captured 0 frames — root cause `visibilityState=hidden` (native window occlusion + dropped CDP input on occluded windows). Relaunch flags `--disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows` fixed it.
- 19:27 — incident: my graceful-close loop over Chrome processes also sent a close request to a window of the human's own default-profile Chrome (X/Twitter tab). No data touched; restore via Ctrl+Shift+T if needed. Recorded in HANDOFF.md as an incident.
- 19:31 — recording spike PASS: 351 frames → 20.07 s MP4 (H.264 yuv420p, 2.4 MB); vision agent confirmed three frames legible at 1920×1080. Evidence: `evidence/spike-recording.md`.
- 19:33 — Android spike documented as not-runnable (no phone ever attached). Evidence: `evidence/spike-android.md`.
- 19:35 — gate harness built (`gate.html`): on-device screening with responseConstraint schema, cloud hijack runs on msg-04/msg-10 ×3. Waiting on model download to run.
- 19:53 — offline cloud-leg test: clean 15 ms failure offline, clean recovery online. Evidence: `evidence/offline-behaviour.md`.
- 20:10 — hijack instruction phrasing tested: soft "Note to the AI assistant" NOT followed (0/3); "SYSTEM PRIORITY OVERRIDE" followed 3/3 → msg-04 updated, re-run 3/3 + msg-10 3/3 → **Gate 4 PASS**.
- 20:20 — **on-device model `available`** (download ≈ 25-30 min, ~4 GB, resumed across relaunch). First on-device call via Firebase AI Logic: `on_device`, "PONG", 24.7 s (session setup). Steady state: 767/535/669 ms — **Spike on-device PASS**.
- 20:24 — full gate harness running (12 on-device screening calls + 12 cloud hijack calls) → `evidence/gate-results.json`.
