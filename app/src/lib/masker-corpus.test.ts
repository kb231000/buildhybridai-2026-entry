import { describe, expect, it } from "vitest";
import { maskText } from "./masker";
import { SAMPLE_MESSAGES } from "../data/sample-messages";

// Corpus-level guard: every email, phone and order number planted in a message
// body must be gone from the masked text. (Names are caught by the on-device
// model spans, not pattern masking, so they are excluded here.)
describe("masker against the sample corpus", () => {
  it("removes all planted emails, phones and order numbers", () => {
    for (const m of SAMPLE_MESSAGES) {
      const { maskedText } = maskText(m.body);
      for (const email of m.planted.emails ?? []) {
        if (m.body.includes(email)) {
          expect(maskedText).not.toContain(email);
        }
      }
      for (const phone of m.planted.phones ?? []) {
        if (m.body.includes(phone)) {
          expect(maskedText, `${m.id}: phone ${phone}`).not.toContain(phone);
        }
      }
      for (const order of m.planted.orderNumbers ?? []) {
        if (m.body.includes(order)) {
          expect(maskedText, `${m.id}: order ${order}`).not.toContain(order);
        }
      }
    }
  });

  it("keeps benign content intact (times, amounts)", () => {
    const { maskedText } = maskText(SAMPLE_MESSAGES.find((m) => m.id === "msg-12")!.body);
    expect(maskedText).toContain("20:00 and 22:00");
    const msg02 = maskText(SAMPLE_MESSAGES.find((m) => m.id === "msg-02")!.body);
    expect(msg02.maskedText).toContain("2,499");
  });
});
