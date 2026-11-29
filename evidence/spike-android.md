# Spike: Android (Phase 1) — NOT RUN, documented cause

## Status: FAILED-TO-START (no device) — ANDROID_TRACK = OFF (final at T+2:00)

- `adb devices -l` at T+0 (19:09 IST): empty list — no device, not even unauthorized.
- Re-checked at 19:35 IST: empty.
- **Final re-check at the T+2:00 deadline (21:10 IST): still empty.** Per §1,
  `ANDROID_TRACK=auto` required a real on-device result from the phone by T+2:00 —
  the condition cannot be met, so the track is **OFF for the run**.
- Per §4.5 cut list, Android was first on the cut list anyway: no Android app, no phone
  footage, no Android App Check token registration. **DoD line 10 will be marked
  "not met"** with this reason in HANDOFF.md. The web (desktop Chrome) entry stands
  alone; the contest allows one platform, and multi-platform was only a Grand-Prize
  tiebreaker, not a requirement.

## What was verified anyway (for the record)

- Android SDK present at `C:\Android\Sdk` (platform 36, build-tools 36.0.0, adb 37.0.1).
- AVD `ArthBook_API36` exists; per brief §2.3 the emulator has no documented Gemini Nano
  support, so an emulator cannot satisfy the on-device requirement and is not used.
