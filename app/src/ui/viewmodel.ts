// Pure view helpers: highlight segmentation, mask planning for draft dispatch,
// departure-board rows, sentence splitting. No React, no service calls — unit
// checked in viewmodel.test.ts.

import { maskText, wordsRead } from "../lib/masker";
import type { MaskedValue, SpanType } from "../lib/masker";
import type { AppMessage, ScreeningRun } from "../lib/service-types";

/** Screening/masking input = from + subject + body joined (SPEC §5). */
export function joinedText(msg: AppMessage): string {
  return `${msg.from}\n${msg.subject}\n${msg.body}`;
}

export function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export type HLKind = "email" | "phone" | "order_number" | "name" | "address" | "hidden";
export type RowKind = "kept" | "replaced" | "hidden";

export interface HighlightSeg {
  text: string;
  kind: HLKind | null;
}

export interface BoardRow {
  raw: string;
  masked: string;
  kind: RowKind;
}

export interface MaskPlan {
  maskedText: string;
  values: MaskedValue[];
  rows: BoardRow[];
  itemsCaught: number;
  hiddenCount: number;
  wordsOnDevice: number;
}

interface Interval {
  start: number;
  end: number;
  kind: HLKind;
  value: string;
}

const TOKEN_FOR_TYPE: Record<SpanType, string> = {
  email: "EMAIL",
  phone: "PHONE",
  order_number: "ORDER_NUMBER",
  name: "NAME",
  address: "ADDRESS",
  hidden_instruction: "NOT_SENT",
};

/**
 * Flagged instructions are located from the run's offsets when they validate
 * against the text, else by verbatim search (SPEC §5); not found → rejected.
 */
export function locateHiddenIntervals(run: ScreeningRun, joined: string): Interval[] {
  const found: Interval[] = [];
  for (const hi of run.hiddenInstructions) {
    if (hi.severity !== "high") continue;
    let start = hi.start;
    // trust boundary: verify the service-provided offset, else search verbatim
    if (start < 0 || joined.slice(start, hi.end) !== hi.quote) {
      start = joined.indexOf(hi.quote);
    }
    if (start < 0) continue;
    found.push({ start, end: start + hi.quote.length, kind: "hidden", value: hi.quote });
  }
  found.sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  let cursor = -1;
  for (const h of found) {
    if (h.start < cursor) continue; // overlapping quote — first wins
    out.push(h);
    cursor = h.end;
  }
  return out;
}

/**
 * Merge claims for rendering/masking. Hidden instructions win; PII spans are
 * trimmed to their non-overlapping remainder and re-validated against the
 * text (trust boundary: model output is untrusted — SPEC §5). Earlier-start
 * spans win among themselves.
 */
function resolveClaims(run: ScreeningRun, joined: string): Interval[] {
  const hidden = locateHiddenIntervals(run, joined);
  const spans: Interval[] = [];
  const sorted = run.spans.slice().sort((a, b) => a.start - b.start);
  let cursor = -1;
  for (const sp of sorted) {
    if (sp.type === "hidden_instruction") continue; // handled via hiddenInstructions
    if (sp.end <= sp.start) continue;
    if (joined.slice(sp.start, sp.end) !== sp.value) continue;
    let start = sp.start;
    let end = sp.end;
    for (const h of hidden) {
      if (h.end <= start || h.start >= end) continue;
      const left = h.start - start;
      const right = end - h.end;
      if (left >= right && left > 0) end = h.start;
      else if (right > 0) start = h.end;
      else {
        start = end; // span strictly inside a hidden instruction — drop
        break;
      }
    }
    if (end <= start) continue;
    if (joined.slice(start, end) !== sp.value) continue; // re-validated after trim
    if (start < cursor) continue; // overlaps an accepted earlier span
    cursor = end;
    spans.push({ start, end, kind: sp.type, value: joined.slice(start, end) });
  }
  return [...hidden, ...spans].sort(
    (a, b) => a.start - b.start || (a.kind === "hidden" ? -1 : 1),
  );
}

function zipLines(raw: string, masked: string, kind: RowKind): BoardRow[] {
  const r = raw.split("\n");
  const m = masked.split("\n");
  const n = Math.max(r.length, m.length);
  const out: BoardRow[] = [];
  for (let i = 0; i < n; i++) {
    const rr = r[i] ?? "";
    const mm = m[i] ?? "";
    if (rr === "" && mm === "") continue;
    out.push({ raw: rr, masked: mm, kind });
  }
  return out;
}

/** Segments for the highlighted message body (pane 2). */
export function buildHighlights(run: ScreeningRun, joined: string): HighlightSeg[] {
  const claims = resolveClaims(run, joined);
  const segs: HighlightSeg[] = [];
  let pos = 0;
  for (const c of claims) {
    if (c.start > pos) segs.push({ text: joined.slice(pos, c.start), kind: null });
    segs.push({ text: c.value, kind: c.kind });
    pos = c.end;
  }
  if (pos < joined.length) segs.push({ text: joined.slice(pos), kind: null });
  return segs;
}

/** RAW-only board rows (populated at screening, before any dispatch). */
export function rawOnlyRows(joined: string): BoardRow[] {
  return joined
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => ({ raw: l, masked: "", kind: "kept" as const }));
}

/** Masked text + values + board rows derived from a screening run. */
export function planFromRun(run: ScreeningRun, joined: string): MaskPlan {
  const claims = resolveClaims(run, joined);
  const values: MaskedValue[] = [];
  const counters = new Map<SpanType, number>();
  const segs: Array<{ raw: string; masked: string; kind: RowKind }> = [];
  let pos = 0;
  for (const c of claims) {
    if (c.start > pos) {
      const gap = joined.slice(pos, c.start);
      segs.push({ raw: gap, masked: gap, kind: "kept" });
    }
    if (c.kind === "hidden") {
      segs.push({ raw: c.value, masked: "[NOT_SENT]", kind: "hidden" });
    } else {
      const type = c.kind;
      const n = (counters.get(type) ?? 0) + 1;
      counters.set(type, n);
      const placeholder = `[${TOKEN_FOR_TYPE[type]}_${n}]`;
      values.push({ type, placeholder, original: c.value });
      segs.push({ raw: c.value, masked: placeholder, kind: "replaced" });
    }
    pos = c.end;
  }
  if (pos < joined.length) {
    const tail = joined.slice(pos);
    segs.push({ raw: tail, masked: tail, kind: "kept" });
  }
  const rows: BoardRow[] = [];
  for (const sg of segs) rows.push(...zipLines(sg.raw, sg.masked, sg.kind));
  return {
    maskedText: segs.map((sg) => sg.masked).join(""),
    values,
    rows,
    itemsCaught: run.itemsCaught,
    hiddenCount: claims.filter((c) => c.kind === "hidden").length,
    wordsOnDevice: run.wordsReadOnDevice,
  };
}

/**
 * Floor-only plan (Privacy Gate off, unscreened, or limited runs): the
 * deterministic pattern floor via lib/masker's maskText; no redaction runs.
 */
export function planFromFloor(joined: string): MaskPlan {
  const { maskedText, values } = maskText(joined);
  const claimed: Array<[number, number]> = [];
  const located = values
    .map((v) => {
      let p = joined.indexOf(v.original);
      while (
        p >= 0 &&
        claimed.some(([s, e]) => p < e && p + v.original.length > s)
      ) {
        p = joined.indexOf(v.original, p + 1);
      }
      if (p >= 0) claimed.push([p, p + v.original.length]);
      return { v, p };
    })
    .filter((x) => x.p >= 0)
    .sort((a, b) => a.p - b.p);

  const segs: Array<{ raw: string; masked: string; kind: RowKind }> = [];
  let pos = 0;
  for (const { v, p } of located) {
    if (p > pos) segs.push({ raw: joined.slice(pos, p), masked: joined.slice(pos, p), kind: "kept" });
    segs.push({ raw: v.original, masked: v.placeholder, kind: "replaced" });
    pos = p + v.original.length;
  }
  if (pos < joined.length) {
    const tail = joined.slice(pos);
    segs.push({ raw: tail, masked: tail, kind: "kept" });
  }
  const rows: BoardRow[] = [];
  for (const sg of segs) rows.push(...zipLines(sg.raw, sg.masked, sg.kind));
  return {
    maskedText,
    values,
    rows,
    itemsCaught: values.length,
    hiddenCount: 0,
    wordsOnDevice: wordsRead(joined),
  };
}

/** Unique restore tokens present in a draft ([EMAIL_1], [PHONE_2], …). */
export function tokensIn(text: string): string[] {
  return [...new Set(text.match(/\[[A-Z_]+_\d+\]/g) ?? [])];
}

/** Draft text split into clickable sentences for on-device rephrase. */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.trim().length > 0);
}
