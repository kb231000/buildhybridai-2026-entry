// Composition root — singletons for the UI layer. Wired to the real
// implementations in lib/models.ts + lib/store.ts.
import { service } from "./models";
import { store } from "./store";
import type { PostwardService, PostwardStore } from "./service-types";

export function getService(): PostwardService {
  return service;
}

export function getStore(): PostwardStore {
  return store;
}

export type { PostwardService, PostwardStore };
