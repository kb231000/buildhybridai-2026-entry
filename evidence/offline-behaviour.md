# Evidence: offline behaviour of the cloud leg (Phase 1)

Test: `tools/offline-test.mjs` — `Network.emulateNetworkConditions(offline:true)` in the
dedicated Chrome, probe page cloud call (`ONLY_IN_CLOUD`, `gemini-3.5-flash-lite`).
2026-11-29 ~19:55 IST.

| Condition | Result |
|---|---|
| navigator.onLine while emulated offline | `false` ✅ |
| Cloud call offline | `ok:false`, clean error in **15 ms**: "Failed to fetch ... generateContent" — no hang, no crash ✅ |
| Back online | `ok:true` in 4614 ms, `source: in_cloud` ✅ |
| **On-device call offline** (model downloaded) | `ok:true` in 13828 ms, `source: on_device`, text "PONG" ✅ — screening genuinely runs with no network |

The 13.8 s offline call pays one-time session re-creation after idle (steady state is
0.5-0.8 s); the app must keep the on-device session warm so offline screening feels instant.
