// Composition root — singletons for the UI layer.
// NOTE: temporary typed stub; wired to the real implementations in
// lib/models.ts + lib/store.ts by the integrator (no logic here).
import type { PostwardService, PostwardStore } from "./service-types";

export function getService(): PostwardService {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  throw new Error("service.ts wiring pending — integrator fills this");
}

export function getStore(): PostwardStore {
  throw new Error("service.ts wiring pending — integrator fills this");
}

export type { PostwardService, PostwardStore };
