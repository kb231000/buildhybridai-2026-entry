// Routing decisions — pure function, unit-tested. The routing table is frozen
// in docs/SPEC.md §3; one model instance per row is created in models.ts.

export type Mode = "ONLY_ON_DEVICE" | "ONLY_IN_CLOUD" | "PREFER_ON_DEVICE";

export type RouteContext = {
  deviceReady: boolean;
  online: boolean;
  gateOn: boolean;
};

export type RouteDecision =
  | { action: "run"; where: "on_device" | "in_cloud"; limited: boolean; needsConfirmation: boolean }
  | { action: "fallback_limited" } // screening limited to pattern masking
  | { action: "hide" } // triage tag not shown
  | { action: "queue_offline" } // cloud task queued until back online
  | { action: "unavailable" };

export function resolveRoute(mode: Mode, ctx: RouteContext): RouteDecision {
  switch (mode) {
    case "ONLY_ON_DEVICE":
      // Screening/triage. Without the device model: screening is limited to
      // pattern masking (badge + confirmation before any cloud call); the
      // triage tag is simply not shown.
      if (ctx.deviceReady) return { action: "run", where: "on_device", limited: false, needsConfirmation: false };
      return { action: "fallback_limited" };
    case "ONLY_IN_CLOUD":
      // Draft reply on masked text. Offline → queued with clear status.
      if (!ctx.online) return { action: "queue_offline" };
      return { action: "run", where: "in_cloud", limited: false, needsConfirmation: false };
    case "PREFER_ON_DEVICE":
      // Rephrase: on device first; SDK falls back to cloud automatically and
      // the badge shows the actual inferenceSource. Without a device model,
      // the call still goes through (cloud fallback) as long as we're online.
      if (ctx.deviceReady || ctx.online) {
        return { action: "run", where: ctx.deviceReady ? "on_device" : "in_cloud", limited: false, needsConfirmation: false };
      }
      return { action: "unavailable" };
  }
}

// Whether a cloud send from the current state needs an explicit user
// confirmation (used when screening is limited to pattern masking only).
export function needsCloudConfirmation(ctx: RouteContext): boolean {
  return !ctx.deviceReady;
}
