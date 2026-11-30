# YouTube upload — metadata (Public)

## Title
Postward — on-device privacy gate for AI-assisted support (Firebase AI Logic hybrid)

## Description
Postward screens every customer-support message on the device with Gemini Nano
(Firebase AI Logic, ONLY_ON_DEVICE): personal data and hidden instructions aimed at AI
assistants are found before anything leaves the browser. Only masked text is sent to
cloud Gemini (gemini-3.5-flash-lite, ONLY_IN_CLOUD) to draft the reply, and real values
are restored only locally on copy. The departure board shows the raw message next to
exactly what was sent — flagged instructions are replaced by [NOT_SENT] on the board
itself. Works offline for the private half; cloud drafts queue and retry automatically.

Entry for the Firebase Hybrid AI Hackathon (#BuildHybridAI 2026).
Source: https://github.com/kb231000/buildhybridai-2026-entry (Apache-2.0).
Stack: Firebase AI Logic hybrid inference (JS SDK 13.4), Vite + React + TypeScript,
Chrome Prompt API (Gemini Nano) via Firebase AI Logic, App Check (debug provider —
contest-accepted for submissions, disclosed).

All demo data is synthetic: fictional people, reserved example.com domains, clearly
fictional order numbers (XX-…).

Chapters:
0:00 The problem and the idea (screen on device → reason in cloud → restore locally)
0:20 Six synthetic messages load; first on-device screening with live highlights
1:10 Privacy Gate off vs on: what the departure board shows
2:00 Departure board: words read on device vs tokens sent to cloud (approximate)
2:15 Offline: screening keeps working; cloud draft queues, then auto-completes
2:40 What Postward does not do (honest limits)

## Tags
Firebase, Firebase AI Logic, Gemini Nano, hybrid inference, on-device AI, privacy,
customer support, Chrome built-in AI, Prompt API, hackathon, BuildHybridAI, Gemini,
App Check, webapp

## Visibility
Public

## Language
English (spoken narration by Deepgram Aura TTS; burned-in English captions on every screen)
