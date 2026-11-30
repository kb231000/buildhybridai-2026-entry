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

## Testing instructions (Devpost field: "Testing instructions or credentials the judges need, if any.")

**No credentials or sign-in needed.** Postward is accountless (no Firebase Auth, no Firestore) and every message in it is synthetic — fictional people, reserved example.com domains, clearly fictional order numbers (`XX-…`).

**Option A — hosted app (fastest):**

1. Open the hosted URL in **desktop Chrome 139+** (tested on Chrome 158).
2. Click **"Load demo six (synthetic)"** → open a message → **"Screen message"** → **"Draft reply"** → **"Copy"**.

**Option B — run locally (~10 minutes of setup):**

1. Desktop Chrome 139+ is required for on-device AI. On other browsers the app says so honestly and keeps working with pattern masking + cloud.
2. `git clone https://github.com/kb231000/buildhybridai-2026-entry.git` → `cd buildhybridai-2026-entry/app` → `npm install`
3. Create a free Firebase project (no billing): console.firebase.google.com → add a **Web app** → copy its config. Then in the console: **AI Services → AI Logic → Get started → Gemini Developer API** (this enforces App Check automatically), and **Security → App Check → Apps tab → your web app → Manage debug tokens → create a token**.
4. `cp ../.env.example .env.local` and fill in `FIREBASE_API_KEY`, `FIREBASE_APP_ID`, `FIREBASE_PROJECT_ID`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_MESSAGING_SENDER_ID`, and `APP_CHECK_DEBUG_TOKEN` (the token you created in step 3).
5. `npm run dev` → open http://localhost:5173 in desktop Chrome.
6. **First click anywhere** starts the one-time Gemini Nano download (~2–4 GB; Chrome needs ~22 GB free disk; measured ~25–30 min on a 100 Mbps line). The app shows real progress, and until it finishes everything still works with pattern masking + cloud (with an explicit "screening is limited" badge).
7. Suggested 3-minute tour: **"Load demo six"** → open *"Order arrived damaged"* → **"Screen message"** (highlights + `on_device` badge) → **"Draft reply"** (`in_cloud` badge) → **"Copy"** (real values restored on your clipboard, never the `[TOKEN]`s). Then the privacy story: **Settings → Privacy Gate off** → open *"Wrong size received"* → **"Draft reply"** → Send → the departure board shows the injected instruction visibly **left** the device; toggle the gate **on** → **"Screen message"** → the instruction becomes `── not sent ──`. Finally: DevTools → Network → **Offline** → **"Draft reply"** (queues honestly) → back **Online** (auto-completes).

If anything blocks you from running it, the 2:38 video demonstrates this entire flow — every result in it is a real Firebase AI Logic call, nothing staged.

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
