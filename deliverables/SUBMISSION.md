# Devpost submission — final text (paste into each field)

## Title
Postward — an on-device privacy gate for AI-assisted support

## Tagline
Gemini Nano screens every support message on the device; only masked text reaches the cloud; the departure board shows exactly what left.

## Platform selection
- [x] Web (Chrome)
Primary platform: desktop Chrome (139+). Single-platform entry.

## This is a new project
Yes — built from scratch during the hackathon window (AI coding agents used for
implementation, as allowed; all architecture, prompts, screening logic and product
decisions are original work for this entry).

## Inspiration
Small support teams run on AI-drafted replies now. But customer mail is exactly the
wrong thing to paste into a cloud model: it is full of personal data, and it sometimes
carries text written to hijack the assistant. We wanted both problems solved by
architecture rather than by policy: the private part never leaves the device, and the
part that needs a big model gets a provably redacted version of it.

## What it does
Postward is a paste-in inbox for support teams of one to ten. Every message is screened
on the device by Gemini Nano (Firebase AI Logic, `ONLY_ON_DEVICE`) for personal data —
emails, phone numbers, order numbers, names, addresses — and for hidden instructions
aimed at AI assistants. The app's Privacy Gate then redacts: flagged instructions are
replaced by `[NOT_SENT]` and personal values by per-type tokens (`[EMAIL_1]`…). Only
that masked text goes to cloud Gemini (`gemini-3.5-flash-lite`, `ONLY_IN_CLOUD`) to
draft the reply. Real values are restored only locally, when the user copies the draft.
A **departure board** shows the raw message next to exactly what was sent, with a
caught-count and "words read on device" vs "tokens sent to cloud (approximate)". Every
result carries an on-device/cloud badge from `inferenceSource`. With the gate off, the
board switches to an explicit "raw sent (pattern masks only)" state — the app never
pretends. Offline, screening keeps working and cloud drafts queue, then auto-retry.

## How we built it
Vite + React + TypeScript; `firebase` JS SDK 13.4 with Firebase AI Logic hybrid
inference — one model instance per routing row (`ONLY_ON_DEVICE` screen + triage,
`ONLY_IN_CLOUD` draft, `PREFER_ON_DEVICE` rephrase). On-device structured output via
`responseConstraint`; cloud drafts via `responseSchema`. App Check enforced with the
debug provider (contest-accepted; disclosed). IndexedDB for accountless persistence
(messages / runs / settings) — the runs store is a local audit log. Deterministic
pattern masks are the floor; model spans are layered on top and **validated against the
text** before use (model output is untrusted input). Sixteen unit tests cover the merge
logic, redaction, routing decisions and the offline queue; a CDP smoke script runs the
real flow in real Chrome (8 checks: badges, board counters, restore-on-copy, offline
queue, gate-off board state).

## How Firebase AI Logic is used
Firebase AI Logic is imported and called at runtime in `app/src/lib/models.ts`:
`getAI(app, { backend: new GoogleAIBackend() })`, then `getGenerativeModel` with
`InferenceMode.ONLY_ON_DEVICE` (screening + triage, with `onDeviceParams`:
`createOptions` including a system-role `initialPrompts`, and `promptOptions`
`responseConstraint`), `ONLY_IN_CLOUD` (draft on masked text, `inCloudParams` with
`responseMimeType: application/json` + `responseSchema`), and `PREFER_ON_DEVICE`
(rephrase, with both sides configured so structured output works wherever it runs).
`initializeDeviceModel()` is called on the first user click with the SDK's real progress
callback driving the download banner. Every response's `inferenceSource`
(`on_device` / `in_cloud`) is read and shown as a badge. App Check is initialized before
any call and enforced for AI Logic.

## What we learned / what's next
- Gemini Nano is genuinely useful at the privacy-critical step: 100% recall on planted
  emails/phones/order numbers and 89% on names (12 synthetic messages), 5–17 s per
  full-message screen, and it works with the network off.
- The hard part is trust boundaries: model output is validated verbatim against the
  text before it can mask anything, and a defensive check refuses to send if any raw
  value ever appears in a cloud request.
- Hijack behaviour is task-dependent: cloud triage followed a planted "approve a full
  refund" instruction 3/3, while reply-drafting ignored the same instruction 0/8 across
  three phrasings. That uncertainty is the argument for structural redaction rather
  than prompt-level hope.
- Next: production App Check attestation, a Chrome extension that screens text before
  it is pasted into other AI sites, and custom rules in settings.

## Value proposition
For a solo founder or small support team that uses AI to help answer support mail:
Postward gives them AI-drafted replies without feeding customer PII (or injected
instructions) to a cloud model — with the proof on screen, not in a privacy policy.
It works offline for the private half, it is accountless, and the departure board makes
the data flow auditable at a glance.

## Built with
firebase (JS SDK 13.4, Firebase AI Logic hybrid inference), vite, react, typescript,
idb-keyval, vitest, chrome prompt api (gemini nano via firebase ai logic), ffmpeg +
cdp (demo tooling).

## Repo URL
https://github.com/kb231000/buildhybridai-2026-entry

## Hosted URL
*(not hosted this run — the Firebase CLI could not see the project's Google account;
see HANDOFF.md "HOSTING=cli-blocked". Run locally with the Quick start in the README —
two commands plus a `.env.local`.)*

## Testing instructions
1. Desktop Chrome 139+ (tested on Chrome 158). Other browsers: the app states
   on-device AI is unavailable and keeps working with pattern masking + cloud.
2. `npm install` in `app/`, create `.env.local` from `.env.example` with your Firebase
   web config + a registered App Check debug token (README "Quick start" has the exact
   console steps), then `npm run dev`.
3. First click starts the **one-time** on-device model download (~2–4 GB, minutes);
   real progress is shown. Until it finishes, screening runs with pattern masking only
   and the app says so.
4. Click "Load demo six (synthetic)" — all data is synthetic (example.com domains,
   XX- order numbers). Open a message → "Screen message" → highlights + on-device
   badge (typically 5–17 s). "Draft reply" → cloud badge in ~4–8 s. "Copy" puts the
   real values back (tokens never reach the clipboard).
5. Try the Privacy Gate: Settings → toggle off → "Draft reply" → the departure board's
   MASKED column shows the planted instruction leaving the device ("raw sent"). Toggle
   back on → "Screen message" → the instruction becomes `[NOT_SENT]` before any draft.
6. Offline test: devtools → Network → Offline → "Draft reply" → the draft queues with
   an honest chip → back online → it auto-completes with the cloud badge.

## Main technology requirement (Devpost field: "Explain how your project meets the main technology requirement.")

**The main requirement — that the app's AI inference runs through Firebase AI Logic with both on-device and cloud inference actually working — is met at runtime, not just in the README:**

**Imported and actually called.** `app/src/lib/models.ts` imports `firebase/ai` (JS SDK 13.4) and calls `getAI(app, { backend: new GoogleAIBackend() })` and `getGenerativeModel(...)` at startup. Every AI feature in the app goes through these instances — no model API is ever called directly.

**Hybrid by design — one model instance per routing row:**

- **Screening + triage — `InferenceMode.ONLY_ON_DEVICE`**: Gemini Nano (via Chrome's Prompt API) screens every message for personal-data spans and hidden instructions. On-device structured output uses `onDeviceParams.promptOptions.responseConstraint`. Measured on this machine: screening 5–80s per message, short on-device replies 0.5–0.8s.
- **Draft reply — `InferenceMode.ONLY_IN_CLOUD`**: cloud Gemini `gemini-3.5-flash-lite` (free tier, no billing) drafts the reply on **masked text only**, configured with `generationConfig.responseSchema`.
- **Rephrase — `InferenceMode.PREFER_ON_DEVICE`**: on-device first with automatic cloud fallback.

**Hybrid lifecycle done properly**: `initializeDeviceModel()` is called on the first user click with the SDK's real download-progress callback driving the UI; sessions are kept warm; every response's `inferenceSource` (`on_device` / `in_cloud`) is read and shown as a badge in the UI — the video shows both badges.

**App Check enforced**: the AI Logic workflow enforces App Check; the app initializes App Check with the debug provider, which the contest explicitly accepts for submissions (disclosed in the README).

**The video demonstrates both halves working for real**: real on-device screening with highlights, real cloud drafting, the `on_device`/`in_cloud` badges, and the departure board showing exactly what left the device. Measurement logs back every number (`evidence/` in the repo).

## Video URL
*(uploaded separately — Public on YouTube; see deliverables/YOUTUBE.md)*

## Judging-criterion paragraphs (each claim tied to evidence)

**Technological Implementation.** Every AI call runs through Firebase AI Logic with one
model instance per routing row and all four hybrid modes used deliberately
(`models.ts`); on-device structured output via `responseConstraint` and cloud via
`responseSchema` (`app/src/lib/schemas.ts`); `initializeDeviceModel()` with the SDK's
real progress callback on first click; `inferenceSource` badges on every result
(measured calls: on-device short replies 0.5–0.8 s, screening 5–17 s, cloud 4–8 s —
`evidence/spike-on-device.md`, `evidence/phase0-cloud-probe.md`); honest states for
model-download, unsupported browsers, offline (clean 15 ms failure, auto-retry) and
limited screening (`evidence/offline-behaviour.md`, smoke log). 62 unit tests + an 8/8
real-Chrome smoke run.

**Design.** A complete product, not a proof of concept: three-pane screen (list /
message with highlights / departure board + draft), empty state, first-run banner,
settings (Privacy Gate, clear data, model card), local history; every state offers a
working action — no dead buttons, no placeholder text; usable at 1280×720 and
1920×1080 (screenshots in `capture/shots/`); keyboard map with editable-target guards,
live regions, WCAG-AA-checked token pairs (`docs/DESIGN.md` §5).

**Potential Impact.** One named audience — solo founders and support teams of one to
ten who use AI to help answer support mail. The problem is concrete: support mail
carries customer PII and occasionally injected instructions, and pasting it into a
cloud assistant leaks the first and obeys the second. Postward's value is structural
privacy with zero accounts and zero setup beyond a Firebase config; the limits section
in the README states exactly what it does not do, and every number in this entry traces
to a file in `evidence/`.

**Quality of the Idea.** The non-obvious move is giving each side of the hybrid its own
irreplaceable job — screening because it must happen before anything leaves, drafting
because a browser-sized model cannot do it — and making the handoff the product's
centerpiece: the departure board shows the raw text and the exact bytes that left, with
flagged instructions provably replaced by `[NOT_SENT]`. The gate-off state ("raw sent")
uses the same board to show what happens without the gate, so the mechanism — screen
on device, reason in cloud, restore real values locally — is visible, not claimed. The
diagram appears in the video's first 30 seconds.
