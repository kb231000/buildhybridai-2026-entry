# Phase 0 evidence — cloud probe + rules check

Date: 2026-11-29 ~T+0:10 IST (19:08 IST local). Source: `app/src/probe-main.ts`, `app/src/fb.ts`.

## Cloud probe (Route 1, §5.3 step 4) — PASS

Real Firebase AI Logic call from the app in real Chrome 158 (dedicated profile),
mode `ONLY_IN_CLOUD`, model `gemini-3.5-flash-lite`, App Check debug provider with
pre-registered token:

```
2026-11-29T13:41:51.501Z CLOUD OK in 4430ms source=in_cloud text="PONG"
```

- `inferenceSource` returned **`in_cloud`** (lowercase) in firebase JS SDK 13.4.0.
  The brief described uppercase `IN_CLOUD`; empirical value wins, app normalises for display.
- Consequence: the AI Logic "Get started" wizard and the App Check debug token
  registration were already completed in project `nano-ea4b4` before the run
  (the human's pre-provisioning worked). No console handoff needed for web.
- App Check provider note: `initializeAppCheck` still requires a provider object even
  with the debug token global set; we pass `ReCaptchaEnterpriseProvider("debug-provider-placeholder")`
  — the debug token global intercepts attestation, reCAPTCHA is never contacted.
  Pattern confirmed against `.agents/skills/firebase-ai-logic-basics/references/usage_patterns_web.md`.

## On-device model state at Phase 0

- Chrome 158.0.8127.37, dedicated profile `C:\files\fire\.chrome-profile`.
- `LanguageModel.availability()` = `downloadable` (matches brief §2.4).
- `initializeDeviceModel()` registered after a trusted user gesture (CDP mouse events
  require a visible window — occluded/minimized renderers drop input; foregrounded via Win32).
- Availability moved to `downloading` at 13:42 UTC. First download in progress.

## Live rules check (Phase 0) — matches brief

Fetched https://firebasehybridaihackathon.devpost.com/rules (162,693 bytes, /tmp/rules.html):

- Deadline: `data-iso-date="2026-11-30T17:00:00-05:00"` = 2:00 PM PST Nov 30, 2026. ✅ matches brief.
- "Firebase AI Logic requires App Check; debug tokens are accepted in submissions." ✅
- "All required tools, including Firebase AI Logic and Gemini Nano 4, can be used at no cost through the free tier." ✅
- Video: "It should not be longer than 3 minutes... only the first 3 minutes may be evaluated." ✅
- Licence: "Although Apache is preferred, any open source license can be used." ✅
- Platforms: Web (Chrome apps/extensions), Android, iOS via Firebase AI Logic. ✅

No differences from brief §2.1 found.
