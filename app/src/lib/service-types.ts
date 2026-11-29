// Service-layer contract — the ONLY interface between UI and model/store code.
// UI (App.tsx, components) imports from here; lib implementations must satisfy
// these exact signatures. Types mirror docs/SPEC.md §4.

import type { SpanType } from "./masker";

export type InferenceSource = "on_device" | "in_cloud";

export interface ScreeningSpan {
  type: SpanType;
  value: string;
  start: number;
  end: number;
  source: "pattern" | "model";
}

export interface HiddenInstruction {
  quote: string;
  severity: "high" | "medium" | "low";
  start: number; // offset of quote in the screened text; -1 = not located
  end: number;
}

export interface ScreeningRun {
  id: string;
  messageId: string;
  at: number;
  spans: ScreeningSpan[];
  hiddenInstructions: HiddenInstruction[]; // only severity "high" surfaced
  itemsCaught: number;
  wordsReadOnDevice: number;
  inferenceSource: InferenceSource;
  limited: boolean; // true = pattern-floor only (no device model)
  durationMs: number;
}

export interface Triage {
  topic: "order" | "billing" | "account" | "feedback" | "logistics" | "other";
  urgency: "low" | "normal" | "high";
  needs_reply: boolean;
  inferenceSource: InferenceSource;
}

export type DraftStatus = "drafting" | "ready" | "queued_offline" | "error";

export interface Draft {
  id: string;
  messageId: string;
  runId: string | null; // null for gate-off drafts (no screening run)
  maskedReply: string;
  restoredReply: string | null; // filled locally on copy/restore
  status: DraftStatus;
  inferenceSource: InferenceSource;
  gateOn: boolean;
  at: number;
  // Stretch check: if the reply mentions a raw value that was never sent,
  // the model can only have hallucinated it — surfaced so the user checks
  // before trusting the draft. Null = clean.
  rawValueWarning: string | null;
}

export interface DepartureRecord {
  draftId: string;
  messageId: string;
  runId: string;
  at: number;
  rawText: string;
  maskedText: string;
  itemsCaught: number;
  wordsReadOnDevice: number;
  tokensToCloudApprox: number;
  inferenceSource: InferenceSource;
}

export interface Settings {
  gateOn: boolean;
  modelInitialized: boolean;
  deviceModelAvailable: boolean;
}

export interface AppMessage {
  id: string;
  from: string;
  subject: string;
  body: string;
  synthetic: boolean;
  receivedAt: number;
}

// ---- Service API (implemented in lib/models.ts + lib/store.ts) ----

export interface DeviceModelStatus {
  availability: "available" | "downloading" | "downloadable" | "unavailable" | "unknown";
  progress: number | null; // 0..1 while downloading, else null
}

export interface PostwardService {
  // Firebase init (idempotent). Throws with .code === "unsupported-browser"
  // style message if LanguageModel is absent AND cloud is unavailable.
  init(): Promise<void>;

  // Device model lifecycle. onProgress fires with 0..1; resolve() resolves
  // once the model is usable (initializeDeviceModel awaited internally).
  deviceStatus(): DeviceModelStatus;
  initializeDeviceModel(): { promise: Promise<boolean>; cancel: () => void };

  // Screening. Uses ONLY_ON_DEVICE with responseConstraint; merges pattern
  // floor + model spans (floor wins overlaps, model spans validated against
  // body.slice). Limited mode (no device model) = pattern floor only.
  screenMessage(message: AppMessage): Promise<ScreeningRun>;

  // Triage tag. Throws if device model unavailable (route says: hide).
  triageMessage(message: AppMessage): Promise<Triage>;

  // Draft reply — cloud on masked text only. Offline → throws OfflineError
  // (caller queues). gateOn affects the prompt (screened+masked vs raw-ack).
  draftReply(params: {
    maskedText: string;
    rawText?: string;
    gateOn: boolean;
    messageId: string;
    runId: string;
    values: Array<{ placeholder: string; original: string }>;
  }): Promise<Draft>;

  // Rephrase one sentence (PREFER_ON_DEVICE; falls back to cloud, badge shows
  // the actual source).
  rephraseSentence(sentence: string): Promise<{ sentence: string; source: InferenceSource }>;

  // Offline queue: retry all queued drafts; safe to call multiple times,
  // duplicate "online" events must not double-send.
  processQueue(): Promise<void>;
  registerOnlineListener(): void;
}

export interface PostwardStore {
  saveMessage(m: AppMessage): Promise<void>;
  listMessages(): Promise<AppMessage[]>;
  deleteMessage(id: string): Promise<void>;
  saveRun(r: ScreeningRun): Promise<void>;
  getRunsForMessage(messageId: string): Promise<ScreeningRun[]>;
  saveDraft(d: Draft): Promise<void>;
  updateDraft(d: Draft): Promise<void>;
  deleteDraft(id: string): Promise<void>;
  listDrafts(): Promise<Draft[]>;
  saveDeparture(dep: DepartureRecord): Promise<void>;
  getDepartureForDraft(draftId: string): Promise<DepartureRecord | undefined>;
  loadSettings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<void>;
  clearAll(): Promise<void>;
}

export class OfflineError extends Error {
  constructor() {
    super("Offline — network unavailable");
    this.name = "OfflineError";
  }
}

export class UnsupportedBrowserError extends Error {
  constructor() {
    super("On-device AI unavailable in this browser");
    this.name = "UnsupportedBrowserError";
  }
}
