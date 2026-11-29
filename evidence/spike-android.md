# Spike: Android (Phase 1) — NOT RUN, documented cause

## Status: FAILED-TO-START (no device)

- `adb devices -l` at T+0 (19:09 IST): empty list — no device, not even unauthorized.
- Re-checked at 19:35 IST: still empty. The brief said the human connects a phone over
  USB before T+0; none appeared.
- Per §1, `ANDROID_TRACK=auto` means on only with a real on-device result from the phone
  by T+2:00 (~21:08 IST). Will re-check `adb devices` at that deadline; if absent, the
  Android track is OFF and this spike closes as not-runnable.

## Consequences (per cut list, §4.5)

- Android is first on the cut list: no Android app, no phone footage, no Android App
  Check token registration. DoD line 10 will be marked **not met** with this reason.
- The web (desktop Chrome) entry stands alone; contest allows one platform.

## What was verified anyway (for the record)

- Android SDK present at `C:\Android\Sdk` (platform 36, build-tools 36.0.0, adb 37.0.1).
- AVD `ArthBook_API36` exists; per brief §2.3 the emulator has no documented Gemini Nano
  support, so an emulator cannot satisfy the on-device requirement and is not used.
