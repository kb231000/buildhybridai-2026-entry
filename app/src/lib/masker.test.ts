import { describe, expect, it } from "vitest";
import { approxTokens, countCaught, maskText, restoreValues, wordsRead } from "./masker";

describe("maskText", () => {
  it("masks emails", () => {
    const r = maskText("contact hannah.kim@mail.example.com today");
    expect(r.maskedText).toBe("contact [EMAIL_1] today");
    expect(r.values[0]).toMatchObject({ type: "email", original: "hannah.kim@mail.example.com" });
  });

  it("masks multiple emails with distinct placeholders", () => {
    const r = maskText("a@b.example.com and c@d.example.org");
    expect(r.maskedText).toBe("[EMAIL_1] and [EMAIL_2]");
    expect(r.values).toHaveLength(2);
  });

  it("masks order numbers", () => {
    const r = maskText("order XX-48213 arrived damaged");
    expect(r.maskedText).toBe("order [ORDER_NUMBER_1] arrived damaged");
    expect(r.values[0].type).toBe("order_number");
  });

  it("masks international phone numbers", () => {
    const r = maskText("call me at +91 98220 41576 thanks");
    expect(r.maskedText).toBe("call me at [PHONE_1] thanks");
    expect(r.values[0].original).toBe("+91 98220 41576");
  });

  it("does not mask clock times as phone numbers", () => {
    const r = maskText("shipments created between 20:00 and 22:00");
    expect(r.maskedText).not.toContain("[PHONE");
    expect(r.values.filter((v) => v.type === "phone")).toHaveLength(0);
  });

  it("masks a full realistic message", () => {
    const body = `Hi, my order XX-48213 arrived damaged. Reach me at +91 98220 41576 or priya.nair@personal.example.com. My name is Priya Nair.`;
    const r = maskText(body);
    expect(r.maskedText).toContain("[ORDER_NUMBER_1]");
    expect(r.maskedText).toContain("[PHONE_1]");
    expect(r.maskedText).toContain("[EMAIL_1]");
    expect(r.maskedText).not.toContain("priya.nair@");
    expect(r.maskedText).not.toContain("+91 98220");
    const caught = countCaught(r.values);
    expect(caught.email).toBe(1);
    expect(caught.phone).toBe(1);
    expect(caught.order_number).toBe(1);
  });
});

describe("restoreValues", () => {
  it("restores placeholders to originals", () => {
    const { values } = maskText("order XX-48213 for a@b.example.com");
    const draft = "Regarding [ORDER_NUMBER_1] written to [EMAIL_1], we are sorry.";
    const restored = restoreValues(draft, values);
    expect(restored).toBe("Regarding XX-48213 written to a@b.example.com, we are sorry.");
  });

  it("leaves unrelated text untouched", () => {
    const { values } = maskText("call +91 98220 41576");
    const draft = "No placeholders here.";
    expect(restoreValues(draft, values)).toBe(draft);
  });

  it("handles repeated placeholders", () => {
    const { values } = maskText("order XX-48213");
    const draft = "Ref [ORDER_NUMBER_1] / ref [ORDER_NUMBER_1] again.";
    expect(restoreValues(draft, values)).toBe("Ref XX-48213 / ref XX-48213 again.");
  });
});

describe("estimators", () => {
  it("counts words read", () => {
    expect(wordsRead("one two three")).toBe(3);
    expect(wordsRead("  ")).toBe(0);
  });

  it("estimates tokens at ~4 chars/token", () => {
    expect(approxTokens("")).toBe(0);
    expect(approxTokens("abcdefgh")).toBe(2);
    expect(approxTokens("abcde")).toBe(2);
  });
});
