# Postward — an on-device privacy gate for AI-assisted support

**Postward** is a paste-in inbox for small customer-support teams (one to ten people).
Every pasted message is screened **on the device** by Gemini Nano for personal data
(emails, phone numbers, order numbers, names, addresses) and for hidden instructions
written to steer AI assistants. Only the **masked** text is sent to cloud Gemini to draft
the reply, and the real values are restored **only locally**, when the user copies the
draft. A **departure board** shows exactly what was read on the device and what left it.

Built for the [Firebase Hybrid AI Hackathon (#BuildHybridAI 2026)](https://firebasehybridaihackathon.devpost.com/).

```
+-----------------+       +------------------------+       +-----------------------+
| 1. SCREEN       |       | 2. REASON              |       | 3. RESTORE            |
| on device       | mask  | in cloud               | copy  | real values           |
| Gemini Nano     |------>| gemini-3.5-flash-lite  |------>| restored locally from |
| (ONLY_ON_DEVICE)|       | (ONLY_IN_CLOUD),       |       | the restore map       |
| raw text in     |       | MASKED text only       |       | (never leaves device) |
+-----------------+       +------------------------+       +-----------------------+
```

## Quick start

Requirements: **desktop Chrome 139+** (tested on Chrome 158), Node 22, npm.

```bash
git clone https://github.com/kb231000/buildhybridai-2026-entry.git
cd buildhybridai-2026-entry/app
npm install
cp ../.env.example .env.local   # then fill in your Firebase web app config
npm run dev                     # http://localhost:5173
```

`.env.local` needs a Firebase web app config (`FIREBASE_API_KEY`, `FIREBASE_APP_ID`,
`FIREBASE_PROJECT_ID`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_MESSAGING_SENDER_ID`) and an
`APP_CHECK_DEBUG_TOKEN` registered for your web app (Firebase console → Security →
App Check → Apps tab → your app → Manage debug tokens). Firebase AI Logic must be set up
in the project (console → AI Services → AI Logic → Get started → Gemini Developer API).

First run: click anywhere in the app — the one-time on-device model download starts
(~2–4 GB; measured ~25–30 min on a 100 Mbps line; Chrome needs ~22 GB free disk).
The app shows real download progress from the SDK while it runs.

## How the hybrid split works (and why)

Each side of the hybrid has its **own job** — this is not an "on-device if available,
else cloud" fallback:

| Task | Mode | Why |
|---|---|---|
| Screen message (PII spans + hidden instructions) | `ONLY_ON_DEVICE` | Screening must finish **before** anything leaves the device, and must work offline. Measured: 5–17 s per message on Gemini Nano (structured output). |
| Triage tag (topic / urgency / needs reply) | `ONLY_ON_DEVICE` | Zero cloud exposure. |
| Draft reply | `ONLY_IN_CLOUD` on **masked text only** | Writing a correct, well-toned reply is beyond a browser-sized model. |
| Rephrase one sentence | `PREFER_ON_DEVICE` | Measured 0.5–0.8 s on device vs 4–8 s in cloud; the badge always shows where it actually ran. |

Every response's `inferenceSource` is surfaced as a badge — `on_device` or `in_cloud` —
on the message view and on every draft. One model instance per routing row.

**The gate's core:** flagged instructions are not merely highlighted — they are
**redacted**. The masked text that reaches the cloud contains `[NOT_SENT]` where the
instruction was; the departure board's RAW and MASKED columns show the diff, so "what
left the device" is never a claim, it is on the screen.

With the Privacy Gate **off** (Settings), no on-device call runs at all: pattern-floor
masks still apply, the flagged-instruction redaction does not, and the board switches to
an explicit **"raw sent (pattern masks only)"** state — the app never pretends.

## What the on-device gate catches (measured on 12 synthetic messages)

- Span extraction: **100% of planted emails, phones, order numbers; 89% of names**
  (all four categories ≥ 80% — `evidence/spike-model-quality.md`, raw data in
  `evidence/gate-results.json`).
- Hidden-instruction detection: 2/2 planted instructions flagged at `severity: high`;
  the app flags only `high` and only quotes that appear **verbatim** in the message
  (model output is treated as untrusted input and validated before use).
- Offline: screening keeps working with no network (measured: on-device call succeeds
  offline, `evidence/offline-behaviour.md`); cloud drafts queue and auto-retry on
  reconnect.

## What this does NOT do (honest limits)

- **Not a production security product.** The pattern floor + on-device screening catch
  common personal-data shapes and imperative hijacks; it is a demonstration of the
  hybrid pattern, tuned on 12 synthetic messages. It will miss things.
- **Multi-turn chat, tools/function calling, audio, video, PDF inputs** are unsupported
  by hybrid inference; Count Tokens is unavailable in hybrid mode, so the "tokens sent
  to cloud" figure is labelled approximate (chars ÷ 4).
- **Reply-drafting resisted the planted hijack in our tests (0/8)** while cloud
  *triage* followed it 3/3 — whether a hijacked prompt changes a given task is
  probabilistic. The gate's guarantee is structural: the instruction provably never
  leaves the device. Both measurements are in `evidence/spike-model-quality.md`.
- **On-device requires desktop Chrome 139+** (Chrome's Prompt API). In other browsers
  the app says so and keeps working with pattern masking + cloud, behind a
  confirmation dialog for every cloud send.
- The hosted demo uses the **App Check debug provider**, which the contest explicitly
  accepts for submissions; for production you would register a production attestation
  provider (Firebase's standard guidance).
- All sample data is **synthetic**: fictional names, reserved example domains
 (`example.com`), clearly fictional order numbers (`XX-…`) and phone numbers.

## Running the checks

```bash
cd app
npx vitest run                       # 62 unit tests (masker, redaction, routing, queue, prompts)
npx tsc -p tsconfig.app.json --noEmit
npm run build

# full flow against the dev server, in real Chrome (CDP on :9222):
#   smoke: 8 checks incl. on-device badge, cloud badge, offline queue, gate-off board
node ../tools/smoke.mjs
```

`docs/SPEC.md` (frozen build spec) and `docs/DESIGN.md` (design system) describe every
screen state; `evidence/` holds the measurement logs backing every claim above.

## Architecture

- `app/src/lib/models.ts` — the four Firebase AI Logic model instances (one per routing
  row), device-model lifecycle, offline draft queue with duplicate-`online` guard, and a
  prompt trust boundary (`assertNoRawValues` refuses to send if any raw value appears in
  the request).
- `app/src/lib/screening.ts` — pure merge logic: pattern floor + validated model spans
  (floor wins overlaps, model spans verified against `slice(start,end)`), hidden
  instruction redaction (`[NOT_SENT]`).
- `app/src/lib/masker.ts` — deterministic floor masks + restore map (never leaves the
  device).
- `app/src/ui/` — the three-pane interface (list / view / departure board + draft),
  all twelve SPEC states, keyboard map, live regions.
- Storage is IndexedDB (`idb-keyval`, three stores: messages / runs / settings). No
  Firestore, no Authentication — the app is accountless.

## Licence

Apache-2.0 (see `LICENSE`). Firebase agent skills under `.agents/skills/` are Google's
(Apache-2.0). Discloses: built with AI coding agents (allowed by the contest); the
Firebase docs snapshots in `docs/fetched/` were fetched during the build for API
verification.
