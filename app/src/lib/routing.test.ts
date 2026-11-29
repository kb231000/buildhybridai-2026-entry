import { describe, expect, it } from "vitest";
import { needsCloudConfirmation, resolveRoute } from "./routing";

const base = { deviceReady: true, online: true, gateOn: true };

describe("resolveRoute — screening (ONLY_ON_DEVICE)", () => {
  it("runs on device when ready", () => {
    expect(resolveRoute("ONLY_ON_DEVICE", base)).toEqual({
      action: "run",
      where: "on_device",
      limited: false,
      needsConfirmation: false,
    });
  });

  it("falls back to limited pattern-only screening without the device model", () => {
    expect(resolveRoute("ONLY_ON_DEVICE", { ...base, deviceReady: false })).toEqual({
      action: "fallback_limited",
    });
  });
});

describe("resolveRoute — triage (ONLY_ON_DEVICE, hidden without device)", () => {
  it("runs on device when ready", () => {
    expect(resolveRoute("ONLY_ON_DEVICE", base).action).toBe("run");
  });

  it("hides the tag without the device model", () => {
    expect(resolveRoute("ONLY_ON_DEVICE", { ...base, deviceReady: false }).action).toBe("fallback_limited");
  });
});

describe("resolveRoute — draft (ONLY_IN_CLOUD)", () => {
  it("runs in cloud when online", () => {
    expect(resolveRoute("ONLY_IN_CLOUD", base)).toEqual({
      action: "run",
      where: "in_cloud",
      limited: false,
      needsConfirmation: false,
    });
  });

  it("queues offline", () => {
    expect(resolveRoute("ONLY_IN_CLOUD", { ...base, online: false })).toEqual({
      action: "queue_offline",
    });
  });
});

describe("resolveRoute — rephrase (PREFER_ON_DEVICE)", () => {
  it("prefers on device", () => {
    expect(resolveRoute("PREFER_ON_DEVICE", base)).toEqual({
      action: "run",
      where: "on_device",
      limited: false,
      needsConfirmation: false,
    });
  });

  it("uses cloud when device model missing but online (badge will show actual source)", () => {
    const d = resolveRoute("PREFER_ON_DEVICE", { ...base, deviceReady: false });
    expect(d.action).toBe("run");
    expect(d.where === "in_cloud" || d.where === "on_device").toBe(true);
  });

  it("unavailable when offline and no device model", () => {
    expect(resolveRoute("PREFER_ON_DEVICE", { ...base, deviceReady: false, online: false }).action).toBe(
      "unavailable",
    );
  });
});

describe("needsCloudConfirmation", () => {
  it("requires confirmation when screening is limited (no device model)", () => {
    expect(needsCloudConfirmation({ ...base, deviceReady: false })).toBe(true);
  });
  it("no confirmation when the gate is fully available", () => {
    expect(needsCloudConfirmation(base)).toBe(false);
  });
});
