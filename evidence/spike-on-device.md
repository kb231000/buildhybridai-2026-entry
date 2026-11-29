# Spike: On-device on web (Phase 1) — PASS

Machine: Windows 11, dedicated Chrome 158.0.8127.37 profile (`.chrome-profile/` inside
the workspace), Firebase AI Logic SDK 13.4.0, `ONLY_ON_DEVICE` mode.

## Model download

- `LanguageModel.availability()`: `downloadable` (19:19 IST) → `downloading` (19:22) →
  `available` (~20:20 IST). First download ≈ 25-30 min at ~150 MB/min; disk went
  31 GB → ~25 GB free during the fetch (no other large consumers running).
- Download started via `model.initializeDeviceModel()` after a **trusted user gesture**
  (CDP-dispatched mouse events count as user activation; synthetic `.click()` does not).
- The download resumed across a browser relaunch.

## Real on-device inference through Firebase AI Logic

First call after download (includes session creation):

```json
{"ok":true,"latencyMs":24739,"source":"on_device","text":"PONG\n"}
```

Steady state (3 consecutive calls):

```json
{"ok":true,"latencyMs":767,"source":"on_device","text":"PONG"}
{"ok":true,"latencyMs":535,"source":"on_device","text":"PING"}
{"ok":true,"latencyMs":669,"source":"on_device","text":"PONG\n"}
```

- `inferenceSource` = `on_device` (lowercase in SDK 13.4) on every call.
- Steady-state latency 0.5-0.8 s for a short reply; first call after a fresh page load
  pays one-time session setup (~25 s observed once; keep the session warm in the app).

## Notes that shape the app

- One model instance per mode; the on-device instance is configured with
  `onDeviceParams.createOptions.expectedInputs/expectedOutputs` (en) and
  `initialPrompts` for the system role (the supported way to steer the on-device model,
  since multi-turn chat is unsupported).
- Text-only + structured output (`responseConstraint`) is the supported on-device surface.
- Awaiting: gate measurements on the 12 synthetic messages (`evidence/spike-model-quality.md`).
