// PostwardStore - SPEC section 4 persistence. idb-keyval over three custom
// stores. Keys: messages store holds msg:<id> + msg-index; runs store holds
// run:<id>, draft:<id>, dep:<id> (plus queue:<draftId> retry payloads used by
// the offline draft queue - see models.ts processQueue); settings store holds
// settings. create-or-update is the same put, so saveDraft doubles as
// updateDraft.

import { clear, createStore, del, entries, get, set } from "idb-keyval";
import type {
  AppMessage,
  DepartureRecord,
  Draft,
  PostwardStore,
  ScreeningRun,
  Settings,
} from "./service-types";

const messagesStore = createStore("postward-messages", "postward-messages");
const runsStore = createStore("postward-runs", "postward-runs");
const settingsStore = createStore("postward-settings", "postward-settings");

const DEFAULT_SETTINGS: Settings = { gateOn: true, modelInitialized: false, deviceModelAvailable: false };

async function getMessageIndex(): Promise<string[]> {
  return (await get<string[]>("msg-index", messagesStore)) ?? [];
}

// msg-index is a read-modify-write structure; concurrent saves (demo load
// adds six messages at once) race on it and last-writer-wins loses rows.
// Serialize ALL index mutations through one promise chain.
let indexChain: Promise<unknown> = Promise.resolve();
function withIndexLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = indexChain.then(fn, fn);
  indexChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export const store: PostwardStore = {
  async saveMessage(m: AppMessage): Promise<void> {
    await set(`msg:${m.id}`, m, messagesStore);
    await withIndexLock(async () => {
      const ids = await getMessageIndex();
      if (!ids.includes(m.id)) await set("msg-index", [...ids, m.id], messagesStore);
    });
  },
  async listMessages(): Promise<AppMessage[]> {
    const ids = await getMessageIndex();
    const msgs = await Promise.all(ids.map((id) => get<AppMessage>(`msg:${id}`, messagesStore)));
    return msgs.filter((m): m is AppMessage => m !== undefined);
  },
  async deleteMessage(id: string): Promise<void> {
    await del(`msg:${id}`, messagesStore);
    await withIndexLock(async () => {
      await set("msg-index", (await getMessageIndex()).filter((x) => x !== id), messagesStore);
    });
  },
  async saveRun(r: ScreeningRun): Promise<void> {
    await set(`run:${r.id}`, r, runsStore);
  },
  async getRunsForMessage(messageId: string): Promise<ScreeningRun[]> {
    const all = await entries<string, ScreeningRun>(runsStore);
    return all
      .filter(([key, run]) => key.startsWith("run:") && run?.messageId === messageId)
      .map(([, run]) => run)
      .sort((a, b) => b.at - a.at); // newest first
  },
  async saveDraft(d: Draft): Promise<void> {
    await set(`draft:${d.id}`, d, runsStore);
  },
  async updateDraft(d: Draft): Promise<void> {
    await set(`draft:${d.id}`, d, runsStore);
  },
  async listDrafts(): Promise<Draft[]> {
    const all = await entries<string, Draft>(runsStore);
    return all
      .filter(([key]) => key.startsWith("draft:"))
      .map(([, d]) => d)
      .sort((a, b) => b.at - a.at); // newest first
  },
  async deleteDraft(id: string): Promise<void> {
    await del(`draft:${id}`, runsStore);
    await deleteQueuePayload(id); // no orphaned retry payload
  },
  async saveDeparture(dep: DepartureRecord): Promise<void> {
    await set(`dep:${dep.draftId}`, dep, runsStore);
  },
  async getDepartureForDraft(draftId: string): Promise<DepartureRecord | undefined> {
    return get<DepartureRecord>(`dep:${draftId}`, runsStore);
  },
  async loadSettings(): Promise<Settings> {
    return (await get<Settings>("settings", settingsStore)) ?? DEFAULT_SETTINGS;
  },
  async saveSettings(s: Settings): Promise<void> {
    await set("settings", s, settingsStore);
  },
  async clearAll(): Promise<void> {
    await Promise.all([clear(messagesStore), clear(runsStore), clear(settingsStore)]);
  },
};

// ---- Offline draft queue payloads (not part of the PostwardStore contract) ----
// The frozen contract gives draftReply() no way to hand its request payload to
// processQueue(), so draftReply persists it under queue:<draftId> before
// throwing OfflineError. processQueue consumes and deletes it on success.

export interface QueuePayload {
  messageId: string;
  runId: string;
  gateOn: boolean;
  maskedText: string;
  values: Array<{ placeholder: string; original: string }>;
}

export async function saveQueuePayload(draftId: string, payload: QueuePayload): Promise<void> {
  await set(`queue:${draftId}`, payload, runsStore);
}

export async function getQueuePayload(draftId: string): Promise<QueuePayload | undefined> {
  return get<QueuePayload>(`queue:${draftId}`, runsStore);
}

export async function deleteQueuePayload(draftId: string): Promise<void> {
  await del(`queue:${draftId}`, runsStore);
}
