# Spike: Cloud on web (Phase 1) — PASS

Full evidence in `evidence/phase0-cloud-probe.md` (passed at T+0:10, well inside the
10-minute budget). Summary:

- Real `generateContent` call through Firebase AI Logic from the app page in the
  dedicated Chrome profile, `ONLY_IN_CLOUD` mode, `gemini-3.5-flash-lite` (free tier).
- Result: `source=in_cloud`, text "PONG", 4430 ms first call.
- Repeated cloud calls during hijack-gate and variant runs: 12+ additional successful
  structured-output calls (`in_cloud` on every response).
- App Check: debug provider with pre-registered token; enforcement accepted it.
- Offline failure mode: clean 15 ms error, full recovery online (see
  `evidence/offline-behaviour.md`).

No blockers for the cloud leg.
