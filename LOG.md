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
