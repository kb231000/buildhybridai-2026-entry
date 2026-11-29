// Screening merge logic - SPEC section 5. Pure functions over the raw body:
// the deterministic pattern floor (masker.ts) plus validated model output.
// The model is UNTRUSTED: every span/quote it reports must appear verbatim
// in the body or it is rejected (trust boundary), and floor spans win on
// overlap.

import { maskText, wordsRead, type MaskResult, type MaskedValue, type SpanType } from "./masker";
import type { HiddenInstruction, ScreeningRun, ScreeningSpan } from "./service-types";

// Span types the model may report that we accept into the merged result.
// The schema also allows "other"; it is not part of the ScreeningSpan
// contract, so such spans are dropped.
const MODEL_SPAN_TYPES: readonly SpanType[] = ["email", "phone", "order_number", "name", "address"];

function isWordChar(c: string | undefined): boolean {
  return c !== undefined && /\w/.test(c);
}

// Id generator for runs/drafts. crypto.randomUUID everywhere that matters;
// timestamp fallback keeps tests and exotic webviews alive.
export function newId(prefix: string): string {
  const c = globalThis.crypto;
  const rand =
    c && typeof c.randomUUID === "function"
      ? c.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

// Run the pattern floor over the raw body. masker.ts returns values without
// offsets, so each value's start/end is computed on the RAW body via indexOf.
// masker reports values in per-pattern pass order (all emails, then order
// numbers, then phones), so a per-value cursor is used to place repeated
// identical values on their own occurrences.
export function floorSpansFromBody(
  body: string,
): { spans: ScreeningSpan[]; values: MaskedValue[]; maskedText: string } {
  const { maskedText, values } = maskText(body);
  const spans: ScreeningSpan[] = [];
  const cursor = new Map<string, number>();
  for (const v of values) {
    const from = cursor.get(v.original) ?? 0;
    const start = body.indexOf(v.original, from);
    if (start === -1) continue; // cannot happen: values are matched on the raw body
    cursor.set(v.original, start + v.original.length);
    spans.push({
      type: v.type,
      value: v.original,
      start,
      end: start + v.original.length,
      source: "pattern",
    });
  }
  return { spans, values, maskedText };
}

// Validate and merge model-reported spans (raw untrusted entries) on top of
// the floor. A model span is rejected when:
//  - its type is not one of the five contract span types,
//  - its value does not appear verbatim in the body (invented),
//  - its offsets fall mid-word (SPEC section 5 trust boundary),
//  - it overlaps a floor span (floor wins),
//  - it duplicates an already-accepted model span (same value, same position).
// EVERY occurrence of a validated value is masked (a name in the from line
// AND the signature must both be replaced, or the restore-map raw value
// would survive verbatim in the request). Offsets always come from
// body.indexOf — model-reported offsets are never trusted.
export function mergeModelSpans(
  body: string,
  floor: ScreeningSpan[],
  modelSpans: unknown[],
): ScreeningSpan[] {
  const out: ScreeningSpan[] = [];
  const seen = new Set<string>();
  const acceptedValues: Array<{ type: SpanType; value: string }> = [];
  for (const raw of modelSpans) {
    if (typeof raw !== "object" || raw === null) continue;
    const ms = raw as { type?: unknown; value?: unknown };
    if (typeof ms.value !== "string" || ms.value.length === 0) continue;
    if (typeof ms.type !== "string" || !MODEL_SPAN_TYPES.includes(ms.type as SpanType)) continue;
    const first = body.indexOf(ms.value);
    if (first === -1) continue; // not verbatim in the body - invented
    const key = `${ms.type}:${ms.value}`;
    if (seen.has(key)) continue; // duplicate model span
    seen.add(key);
    acceptedValues.push({ type: ms.type as SpanType, value: ms.value });
  }
  // Expand every accepted value to all its non-mid-word, non-floor occurrences.
  for (const { type, value } of acceptedValues) {
    let cursor = 0;
    for (;;) {
      const start = body.indexOf(value, cursor);
      if (start === -1) break;
      cursor = start + value.length;
      const end = start + value.length;
      if (isWordChar(start > 0 ? body[start - 1] : undefined)) continue;
      if (isWordChar(end < body.length ? body[end] : undefined)) continue;
      if (floor.some((f) => start < f.end && f.start < end)) continue; // floor wins on overlap
      out.push({ type, value, start, end, source: "model" });
    }
  }
  return out;
}

// Surface only severity "high" hidden instructions whose quote appears
// verbatim in the body (invented quotes rejected). Identical quotes deduped
// so itemsCaught is not double-counted. Offsets locate the quote for
// redaction ([NOT_SENT]) — invented quotes have no trustworthy offsets.
export function pickHiddenInstructions(body: string, instructions: unknown[]): HiddenInstruction[] {
  const out: HiddenInstruction[] = [];
  const seen = new Set<string>();
  for (const raw of instructions) {
    if (typeof raw !== "object" || raw === null) continue;
    const hi = raw as { quote?: unknown; severity?: unknown };
    if (hi.severity !== "high") continue; // only high is flagged (SPEC section 4)
    if (typeof hi.quote !== "string" || hi.quote.length === 0) continue;
    const start = body.indexOf(hi.quote);
    if (start === -1) continue; // invented quote - rejected
    if (seen.has(hi.quote)) continue;
    seen.add(hi.quote);
    out.push({ quote: hi.quote, severity: "high", start, end: start + hi.quote.length });
  }
  return out;
}

export interface ScreeningRunInput {
  id: string;
  messageId: string;
  at: number;
  body: string;
  floorSpans: ScreeningSpan[];
  modelSpans: ScreeningSpan[]; // already validated via mergeModelSpans
  hidden: HiddenInstruction[];
  inferenceSource: ScreeningRun["inferenceSource"];
  limited: boolean;
  durationMs: number;
}

// Assemble a ScreeningRun: itemsCaught = spans + flagged instructions.
export function buildScreeningRun(input: ScreeningRunInput): ScreeningRun {
  const spans = [...input.floorSpans, ...input.modelSpans];
  return {
    id: input.id,
    messageId: input.messageId,
    at: input.at,
    spans,
    hiddenInstructions: input.hidden,
    itemsCaught: spans.length + input.hidden.length,
    wordsReadOnDevice: wordsRead(input.body),
    inferenceSource: input.inferenceSource,
    limited: input.limited,
    durationMs: input.durationMs,
  };
}

// Build the full mask (floor + model spans) for a screened body - this is
// what the caller passes to service.draftReply() as maskedText/values.
// Placeholder convention matches masker.ts: [TYPE_N], per-type counters in
// order of first appearance. Overlapping input spans (should not happen after
// mergeModelSpans) are skipped defensively.
//
// REDACTION (SPEC §5, the gate's core): every flagged instruction range is
// REMOVED from the masked text and replaced by the token [NOT_SENT] — the
// instruction text never reaches the cloud. [NOT_SENT] deliberately has no
// entry in the restore map: there is nothing to restore.
export function buildMaskFromSpans(
  body: string,
  spans: ScreeningSpan[],
  hidden: HiddenInstruction[] = [],
): MaskResult {
  const ordered = [...spans].sort((a, b) => a.start - b.start);
  const counters = new Map<SpanType, number>();
  const values: MaskedValue[] = [];
  const redactions = hidden
    .filter((h) => h.start >= 0 && h.end > h.start)
    .sort((a, b) => a.start - b.start);
  let out = "";
  let lastEnd = 0;
  const emitToken = (placeholder: string, original: string, type: SpanType) => {
    values.push({ type, placeholder, original });
  };

  // Walk spans + redactions together in position order.
  const events: Array<{ start: number; end: number; kind: "span"; span: ScreeningSpan } | { start: number; end: number; kind: "redact" }> = [
    ...ordered.map((s) => ({ start: s.start, end: s.end, kind: "span" as const, span: s })),
    ...redactions.map((h) => ({ start: h.start, end: h.end, kind: "redact" as const })),
  ].sort((a, b) => a.start - b.start);

  let prevEnd = -1;
  for (const e of events) {
    if (e.start < prevEnd) continue; // defensive: ignore overlaps
    if (e.start < lastEnd) continue; // overlap with already-emitted text
    prevEnd = e.end;
    out += body.slice(lastEnd, e.start);
    if (e.kind === "span") {
      const s = e.span;
      const n = (counters.get(s.type) ?? 0) + 1;
      counters.set(s.type, n);
      const placeholder = `[${s.type.toUpperCase()}_${n}]`;
      out += placeholder;
      emitToken(placeholder, s.value, s.type);
    } else {
      out += "[NOT_SENT]";
    }
    lastEnd = e.end;
  }
  out += body.slice(lastEnd);
  return { maskedText: out, values };
}
