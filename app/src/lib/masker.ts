// Deterministic pattern masking — the floor of the privacy gate.
// The on-device model's spans are layered on top of these; the mask format
// [EMAIL_1], [PHONE_2], ... is what the cloud model sees. The restore map
// never leaves the device.

export type SpanType =
  | "email"
  | "phone"
  | "order_number"
  | "name"
  | "address"
  | "hidden_instruction";

export type MaskedValue = {
  type: SpanType;
  placeholder: string;
  original: string;
};

export type MaskResult = {
  maskedText: string;
  values: MaskedValue[];
};

const PATTERNS: Array<{ type: SpanType; re: RegExp }> = [
  // emails
  { type: "email", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  // international phone numbers: +CC XXXX XXXXXX, (+CC) ..., 0XX-XXX-XXXX etc.
  // Match runs of digit groups (with optional +CC prefix and parens), validate
  // digit count in the callback.
  {
    type: "phone",
    re: /(?:\+\d{1,3}[\s-]?)?(?:\(\d{1,4}\)[\s-]?)?\d[\d\s-]{5,14}\d/g,
  },
  // order numbers like XX-48213 (two letters, dash, 4-6 digits)
  { type: "order_number", re: /\b[A-Z]{2}-\d{4,6}\b/g },
];

function looksLikePhone(s: string): boolean {
  const digits = s.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

function looksLikeTime(s: string): boolean {
  // avoid masking times like 20:00-22:00 or digits inside them
  return /^\d{1,2}[:.]\d{2}/.test(s.trim());
}

export function maskText(text: string): MaskResult {
  const values: MaskedValue[] = [];
  const counters: Partial<Record<SpanType, number>> = {};
  let out = text;

  const placeholderFor = (type: SpanType): string => {
    counters[type] = (counters[type] ?? 0) + 1;
    return `[${type.toUpperCase()}_${counters[type]}]`;
  };

  // Order matters: emails first, then order numbers, then phones (phone regex is greedy).
  for (const { type, re } of PATTERNS) {
    out = out.replace(re, (match) => {
      if (type === "phone") {
        if (!looksLikePhone(match) || looksLikeTime(match)) return match;
        // Skip matches that are part of an order number already masked contextually
        if (/\b[A-Z]{2}-/.test(match)) return match;
      }
      if (type === "order_number" && looksLikeTime(match)) return match;
      const placeholder = placeholderFor(type);
      values.push({ type, placeholder, original: match });
      return placeholder;
    });
  }

  return { maskedText: out, values };
}

// Restore the real values into a draft that contains placeholders.
// Values not present in the draft are left out silently.
export function restoreValues(draft: string, values: MaskedValue[]): string {
  let out = draft;
  for (const v of values) {
    out = out.split(v.placeholder).join(v.original);
  }
  return out;
}

export function countCaught(values: MaskedValue[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const v of values) {
    counts[v.type] = (counts[v.type] ?? 0) + 1;
  }
  return counts;
}

export function wordsRead(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

// Approximate tokens sent to cloud (Count Tokens is unavailable in hybrid
// mode). ~4 chars per token is the standard rough estimate; labelled
// "approximate" everywhere it is shown.
export function approxTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
