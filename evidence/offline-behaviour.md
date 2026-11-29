# Evidence: offline behaviour of the cloud leg (Phase 1)

Test: `tools/offline-test.mjs` — `Network.emulateNetworkConditions(offline:true)` in the
dedicated Chrome, probe page cloud call (`ONLY_IN_CLOUD`, `gemini-3.5-flash-lite`).
2026-11-29 ~19:55 IST.

| Condition | Result |
|---|---|
| navigator.onLine while emulated offline | `false` ✅ |
| Cloud call offline | `ok:false`, clean error in **15 ms**: "Failed to fetch ... generateContent" — no hang, no crash ✅ |
| Back online | `ok:true` in 4614 ms, `source: in_cloud` ✅ |

Implications for the app (beat 5 of the demo):

- The cloud draft step can detect failure fast and surface an explicit queued state.
- Recovery is a plain retry — no special re-auth or token churn needed for App Check.
- Still to verify once the on-device model is downloaded: screening (on-device) works
  while offline — required for "offline: screening still runs".
