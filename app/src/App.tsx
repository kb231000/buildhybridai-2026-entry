// App.tsx — Postward UI shell + state machine.
// ALL service/store access is wrapped here (svc / db / tryStore) so the state
// machine is complete and testable independently of the lib/ wiring: while the
// stubs throw, every action lands in a designed state (error / limited / queued).

import { useEffect, useMemo, useRef, useState } from "react";
import { getService, getStore } from "./lib/service";
import { OfflineError } from "./lib/service-types";
import type {
  AppMessage,
  DepartureRecord,
  DeviceModelStatus,
  Draft,
  PostwardService,
  PostwardStore,
  ScreeningRun,
  Settings,
  Triage,
} from "./lib/service-types";
import { approxTokens, restoreValues, wordsRead } from "./lib/masker";
import { SAMPLE_MESSAGES, SYNTHETIC_DISCLAIMER } from "./data/sample-messages";
import { Banner } from "./ui/Banner";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { DepartureBoard } from "./ui/DepartureBoard";
import type { BoardMaskedState } from "./ui/DepartureBoard";
import { DraftPane } from "./ui/DraftPane";
import { EmptyState } from "./ui/EmptyState";
import { HistoryList } from "./ui/HistoryList";
import type { HistoryEntry } from "./ui/HistoryList";
import { MessageList } from "./ui/MessageList";
import { MessageView } from "./ui/MessageView";
import { SettingsDrawer } from "./ui/SettingsDrawer";
import { useElapsed } from "./ui/useElapsed";
import { joinedText, planFromFloor, planFromRun, rawOnlyRows, tokensIn } from "./ui/viewmodel";
import type { MaskPlan } from "./ui/viewmodel";

// ---------- service access (the only place getService/getStore are called) ----------

function svc(): PostwardService | null {
  try {
    return getService(); // TODO(integrator): stub throws until lib/models.ts is wired
  } catch {
    return null;
  }
}

function db(): PostwardStore | null {
  try {
    return getStore(); // TODO(integrator): stub throws until lib/store.ts is wired
  } catch {
    return null;
  }
}

// ponytail: store writes are best-effort after optimistic UI state — acceptable
// while lib/ is stubbed; upgrade path: surface failures once the real store lands.
function tryStore(run: (st: PostwardStore) => Promise<unknown>): void {
  const st = db();
  if (!st) return;
  void run(st).catch(() => undefined);
}

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function isOfflineError(err: unknown): boolean {
  return (
    err instanceof OfflineError ||
    (typeof err === "object" && err !== null && (err as { name?: string }).name === "OfflineError")
  );
}

/** Editable-target guard: shortcuts never fire while typing (DESIGN §5.2). */
function isEditableTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "true");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

const DEFAULT_SETTINGS: Settings = { gateOn: true, modelInitialized: false, deviceModelAvailable: false };
const DEMO_IDS = ["msg-01", "msg-02", "msg-04", "msg-05", "msg-06", "msg-10"];
const hasDeviceModelApi =
  typeof (window as unknown as { LanguageModel?: unknown }).LanguageModel !== "undefined";
const chromeVersion = navigator.userAgent.match(/Chrome\/([\d.]+)/)?.[1] ?? null;

type ConfirmState = { kind: "send-masked"; plan: MaskPlan } | { kind: "clear-data" } | null;

export default function App() {
  // ---------- state ----------
  const [boot, setBoot] = useState<"loading" | "ready">("loading");
  const [bootError, setBootError] = useState<string | null>(null);
  const [messages, setMessages] = useState<AppMessage[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [runs, setRuns] = useState<Record<string, ScreeningRun>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [departures, setDepartures] = useState<Record<string, DepartureRecord>>({});
  const [triageByMsg, setTriageByMsg] = useState<Record<string, Triage>>({});
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [screeningId, setScreeningId] = useState<string | null>(null);
  const [screenError, setScreenError] = useState<string | null>(null);
  const [draftingId, setDraftingId] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [rephrasing, setRephrasing] = useState(false);
  const [selectedSentence, setSelectedSentence] = useState<string | null>(null);
  const [showRestored, setShowRestored] = useState(false);
  const [copyNote, setCopyNote] = useState<string | null>(null);
  const [pasteValue, setPasteValue] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [firstRunDismissed, setFirstRunDismissed] = useState(false);
  const [unsupportedDismissed, setUnsupportedDismissed] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [device, setDevice] = useState<DeviceModelStatus | null>(null);
  const [download, setDownload] = useState<{
    active: boolean;
    progress: number | null;
    error: string | null;
  }>({ active: false, progress: null, error: null });
  const [historyOpen, setHistoryOpen] = useState(true);
  const [politeMsg, setPoliteMsg] = useState("");
  const [assertiveMsg, setAssertiveMsg] = useState("");

  // refs mirroring state for async callbacks + listeners
  const settingsRef = useRef(settings);
  const messagesRef = useRef(messages);
  const selectedIdRef = useRef(selectedId);
  const runsRef = useRef(runs);
  const draftsRef = useRef(drafts);
  const screeningRef = useRef(false);
  const draftingRef = useRef(false);
  const lastPlansRef = useRef<Record<string, MaskPlan>>({});
  const pasteRef = useRef<HTMLTextAreaElement | null>(null);
  const initGuardRef = useRef(false);
  const cancelInitRef = useRef<(() => void) | null>(null);
  const ensureModelRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);
  useEffect(() => {
    runsRef.current = runs;
  }, [runs]);
  useEffect(() => {
    draftsRef.current = drafts;
  }, [drafts]);

  function announce(polite?: string, assertive?: string): void {
    if (polite) setPoliteMsg(polite);
    if (assertive) setAssertiveMsg(assertive);
  }

  function updateSettings(patch: Partial<Settings>): void {
    const next = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    tryStore((st) => st.saveSettings(next));
  }

  async function refreshDrafts(): Promise<void> {
    const st = db();
    if (!st) return;
    try {
      const all = await st.listDrafts();
      const latest: Record<string, Draft> = {};
      for (const d of all) {
        const cur = latest[d.messageId];
        if (!cur || d.at > cur.at) latest[d.messageId] = d;
      }
      draftsRef.current = latest;
      setDrafts(latest);
    } catch {
      /* keep current view state */
    }
  }

  // ---------- boot ----------
  async function bootstrap(): Promise<void> {
    try {
      const st = db();
      if (!st) throw new Error("Local store unavailable — lib wiring pending");
      const [storedSettings, storedMessages] = await Promise.all([
        st.loadSettings(),
        st.listMessages(),
      ]);
      const merged = { ...DEFAULT_SETTINGS, ...storedSettings };
      settingsRef.current = merged;
      setSettings(merged);
      const sorted = [...storedMessages].sort((a, b) => b.receivedAt - a.receivedAt);
      messagesRef.current = sorted;
      setMessages(sorted);
      // hydrate latest run per message so history + reload-into-view survive a reload
      const latestRuns: Record<string, ScreeningRun> = {};
      for (const m of sorted) {
        try {
          const rs = await st.getRunsForMessage(m.id);
          const latest = rs.slice().sort((a, b) => b.at - a.at)[0];
          if (latest) latestRuns[m.id] = latest;
        } catch {
          /* one message's history missing — keep the rest */
        }
      }
      runsRef.current = latestRuns;
      setRuns(latestRuns);
      await refreshDrafts();
      setBoot("ready");
    } catch (err) {
      setBoot("ready");
      setBootError(errMsg(err));
    }
    // service init is non-fatal: unsupported browsers / missing config surface via banners
    try {
      const s = svc();
      if (s) {
        await s.init();
        s.registerOnlineListener();
        setDevice(s.deviceStatus());
      }
    } catch {
      /* init failure — limited mode + banners still function */
    }
  }

  useEffect(() => {
    let alive = true;
    void (async () => {
      await bootstrap();
      if (!alive) return;
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- online / offline queue ----------
  useEffect(() => {
    const onOnline = (): void => {
      setOnline(true);
      void (async () => {
        const s = svc();
        if (!s) return;
        try {
          await s.processQueue();
        } catch {
          /* queue keeps its state */
        }
        await refreshDrafts(); // queued drafts flip to ready/error here
      })();
    };
    const onOffline = (): void => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- device model lifecycle (one-time setup on first user click) ----------
  function ensureDeviceModel(): void {
    if (initGuardRef.current) return;
    initGuardRef.current = true;
    const s = svc();
    if (!s) {
      initGuardRef.current = false;
      return;
    }
    let status: DeviceModelStatus;
    try {
      status = s.deviceStatus();
    } catch {
      initGuardRef.current = false;
      return;
    }
    setDevice(status);
    if (status.availability === "unavailable") {
      initGuardRef.current = false;
      return;
    }
    if (status.availability === "available") {
      const next = { ...settingsRef.current, modelInitialized: true, deviceModelAvailable: true };
      settingsRef.current = next;
      setSettings(next);
      tryStore((st) => st.saveSettings(next));
      return;
    }
    // downloading | downloadable | unknown → drive the one-time setup with real progress
    setDownload({ active: true, progress: status.progress ?? null, error: null });
    let handle: { promise: Promise<boolean>; cancel: () => void };
    try {
      handle = s.initializeDeviceModel();
    } catch (err) {
      setDownload({ active: false, progress: null, error: errMsg(err) });
      initGuardRef.current = false;
      return;
    }
    cancelInitRef.current = handle.cancel;
    const poll = window.setInterval(() => {
      try {
        const st = s.deviceStatus();
        setDevice(st);
        if (st.progress !== null) {
          setDownload((d) => (d.active ? { ...d, progress: st.progress } : d));
        }
      } catch {
        /* keep last known */
      }
    }, 300);
    handle.promise
      .then((ok) => {
        window.clearInterval(poll);
        setDownload({ active: false, progress: null, error: null });
        const next = {
          ...settingsRef.current,
          modelInitialized: ok,
          deviceModelAvailable: ok,
        };
        settingsRef.current = next;
        setSettings(next);
        tryStore((st) => st.saveSettings(next));
      })
      .catch((err: unknown) => {
        window.clearInterval(poll);
        setDownload({ active: false, progress: null, error: errMsg(err) });
      })
      .finally(() => {
        cancelInitRef.current = null;
      });
  }

  ensureModelRef.current = ensureDeviceModel;

  // Session warm-up: triggered by the first user click anywhere (never on load) — SPEC §3.
  useEffect(() => {
    const onClick = (): void => ensureModelRef.current();
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);

  function handleCancelDownload(): void {
    cancelInitRef.current?.();
    setDownload({ active: false, progress: null, error: null });
    // gate stays usable: pattern-floor masking + confirmation-gated cloud (SPEC §2)
  }

  function handleRetryDownload(): void {
    initGuardRef.current = false;
    ensureDeviceModel();
  }

  // ---------- message actions ----------
  function focusPaste(): void {
    pasteRef.current?.focus();
  }

  function handleAddMessage(): void {
    const text = pasteValue.trim();
    if (!text) {
      pasteRef.current?.focus();
      announce("Paste a message first");
      return;
    }
    const nl = text.indexOf("\n");
    const subject = nl > 0 ? text.slice(0, nl).trim().slice(0, 120) : "Pasted message";
    const body = nl > 0 ? text.slice(nl + 1).trim() : text;
    const msg: AppMessage = {
      id: `usr-${Date.now()}`,
      from: "Pasted message",
      subject,
      body,
      synthetic: false,
      receivedAt: Date.now(),
    };
    setMessages((prev) => [msg, ...prev]);
    selectedIdRef.current = msg.id;
    setSelectedId(msg.id);
    setPasteValue("");
    setBootError(null);
    announce("Message added");
    tryStore((st) => st.saveMessage(msg));
  }

  function handleLoadDemo(): void {
    const now = Date.now();
    const demo: AppMessage[] = [];
    for (let i = 0; i < DEMO_IDS.length; i++) {
      const s = SAMPLE_MESSAGES.find((m) => m.id === DEMO_IDS[i]);
      if (s) {
        demo.push({
          id: s.id,
          from: s.from,
          subject: s.subject,
          body: s.body,
          synthetic: true,
          receivedAt: now - i * 60_000,
        });
      }
    }
    setMessages((prev) => {
      const merged = [...demo, ...prev.filter((p) => !demo.some((d) => d.id === p.id))];
      return merged.sort((a, b) => b.receivedAt - a.receivedAt);
    });
    setSelectedId(null);
    setBootError(null);
    announce("Demo six loaded — synthetic sample data");
    tryStore((st) => Promise.all(demo.map((m) => st.saveMessage(m))));
  }

  function handleSelect(id: string): void {
    selectedIdRef.current = id;
    setSelectedId(id);
    setScreenError(null);
    setDraftError(null);
    setSelectedSentence(null);
    setShowRestored(false);
    setCopyNote(null);
    const st = db();
    if (!st) return;
    void (async () => {
      try {
        const rs = await st.getRunsForMessage(id);
        const latest = rs.slice().sort((a, b) => b.at - a.at)[0];
        if (latest) {
          runsRef.current = { ...runsRef.current, [id]: latest };
          setRuns((prev) => ({ ...prev, [id]: latest }));
        }
      } catch {
        /* no run yet */
      }
      try {
        const all = await st.listDrafts();
        const mine = all.filter((d) => d.messageId === id).sort((a, b) => b.at - a.at);
        const latestDraft = mine[0] ?? null;
        if (latestDraft) {
          setDrafts((prev) => ({ ...prev, [id]: latestDraft }));
          try {
            const dep = await st.getDepartureForDraft(latestDraft.id);
            if (dep) setDepartures((prev) => ({ ...prev, [dep.draftId]: dep }));
          } catch {
            /* departure optional */
          }
        } else {
          setDrafts((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
        }
      } catch {
        /* keep current */
      }
    })();
  }

  // ---------- screening (state transition: selected → screening → screened | limited | error) ----------
  function handleScreen(): void {
    const msg = messagesRef.current.find((m) => m.id === selectedIdRef.current);
    if (!msg || screeningRef.current) return;
    screeningRef.current = true;
    setScreeningId(msg.id);
    setScreenError(null);
    ensureDeviceModel(); // first screen in a session also warms the model (guarded)
    announce("Screening on device…");
    void (async () => {
      try {
        const s = svc();
        if (!s) throw new Error("Service unavailable — lib wiring pending");
        const run = await s.screenMessage(msg);
        runsRef.current = { ...runsRef.current, [msg.id]: run };
        setRuns((prev) => ({ ...prev, [msg.id]: run }));
        const hidden = run.hiddenInstructions.length;
        announce(
          `Screening complete — ${run.itemsCaught} caught${
            hidden > 0 ? `, ${hidden} hidden instruction not sent` : ""
          }`,
        );
        try {
          const t = await s.triageMessage(msg); // chip hidden when this throws
          setTriageByMsg((prev) => ({ ...prev, [msg.id]: t }));
        } catch {
          /* triage optional per SPEC routing table */
        }
      } catch (err) {
        setScreenError(errMsg(err));
        announce(undefined, "Screening failed — nothing was sent");
      } finally {
        screeningRef.current = false;
        setScreeningId(null);
      }
    })();
  }

  // ---------- masking plans ----------
  /** Plan for a NEW dispatch: gate on + run → run masks; otherwise floor-only. */
  function planForDispatch(msg: AppMessage): MaskPlan {
    const run = runsRef.current[msg.id] ?? null;
    const joined = joinedText(msg);
    return run && settingsRef.current.gateOn ? planFromRun(run, joined) : planFromFloor(joined);
  }

  /** Plan for an EXISTING draft (copy/preview/board): what was actually sent. */
  function planForView(msg: AppMessage, draft: Draft | null): MaskPlan {
    const run = runsRef.current[msg.id] ?? null;
    const joined = joinedText(msg);
    return draft !== null && draft.gateOn && run ? planFromRun(run, joined) : planFromFloor(joined);
  }

  // ---------- drafting (transitions: drafting → draft-ready | queued_offline | error) ----------
  function requestDraft(): void {
    const msg = messagesRef.current.find((m) => m.id === selectedIdRef.current);
    if (!msg || draftingRef.current) return;
    const run = runsRef.current[msg.id] ?? null;
    const plan = planForDispatch(msg);
    lastPlansRef.current[msg.id] = plan;
    // Floor-only sends (gate off, limited run, or unscreened) always confirm first — SPEC §5.
    const needsConfirm = !settingsRef.current.gateOn || !run || run.limited;
    if (needsConfirm) setConfirm({ kind: "send-masked", plan });
    else void dispatchDraft(plan);
  }

  async function dispatchDraft(plan: MaskPlan): Promise<void> {
    const msg = messagesRef.current.find((m) => m.id === selectedIdRef.current);
    if (!msg || draftingRef.current) return;
    draftingRef.current = true;
    setDraftingId(msg.id);
    setDraftError(null);
    setConfirm(null);
    setSelectedSentence(null);
    setShowRestored(false);
    const run = runsRef.current[msg.id] ?? null;
    const gateOn = settingsRef.current.gateOn;
    announce("Drafting in cloud…");
    try {
      const s = svc();
      if (!s) throw new Error("Service unavailable — lib wiring pending");
      const draft = await s.draftReply({
        maskedText: plan.maskedText,
        rawText: joinedText(msg),
        gateOn,
        messageId: msg.id,
        runId: run?.id ?? "",
        values: plan.values,
      });
      draftsRef.current = { ...draftsRef.current, [msg.id]: draft };
      setDrafts((prev) => ({ ...prev, [msg.id]: draft }));
      const dep: DepartureRecord = {
        draftId: draft.id,
        messageId: msg.id,
        runId: run?.id ?? "",
        at: Date.now(),
        rawText: joinedText(msg),
        maskedText: plan.maskedText,
        itemsCaught: run ? run.itemsCaught : plan.values.length,
        wordsReadOnDevice: run ? run.wordsReadOnDevice : wordsRead(joinedText(msg)),
        tokensToCloudApprox: approxTokens(plan.maskedText),
        inferenceSource: draft.inferenceSource,
      };
      setDepartures((prev) => ({ ...prev, [dep.draftId]: dep }));
      tryStore((st) => st.saveDeparture(dep));
      announce("Draft ready");
    } catch (err) {
      if (isOfflineError(err)) {
        const queued: Draft = {
          id: `draft-${Date.now()}`,
          messageId: msg.id,
          runId: run?.id ?? "",
          maskedReply: plan.maskedText, // pending payload — processQueue retries from the store
          restoredReply: null,
          status: "queued_offline",
          inferenceSource: "in_cloud",
          gateOn,
          at: Date.now(),
        };
        draftsRef.current = { ...draftsRef.current, [msg.id]: queued };
        setDrafts((prev) => ({ ...prev, [msg.id]: queued }));
        tryStore((st) => st.saveDraft(queued)); // caller queues on OfflineError (service contract)
        announce("Offline — reply queued on device");
      } else {
        const failed: Draft = {
          id: `draft-${Date.now()}`,
          messageId: msg.id,
          runId: run?.id ?? "",
          maskedReply: "",
          restoredReply: null,
          status: "error",
          inferenceSource: "in_cloud",
          gateOn,
          at: Date.now(),
        };
        draftsRef.current = { ...draftsRef.current, [msg.id]: failed };
        setDrafts((prev) => ({ ...prev, [msg.id]: failed }));
        tryStore((st) => st.saveDraft(failed));
        setDraftError(errMsg(err));
        announce(undefined, "Drafting failed — nothing was sent");
      }
    } finally {
      draftingRef.current = false;
      setDraftingId(null);
    }
  }

  async function handleRetryQueued(): Promise<void> {
    const s = svc();
    if (!s) {
      setDraftError("Service unavailable — lib wiring pending");
      return;
    }
    try {
      await s.processQueue();
    } catch (err) {
      setDraftError(errMsg(err));
      return;
    }
    await refreshDrafts();
  }

  function handleDeleteQueued(): void {
    const id = selectedIdRef.current;
    if (!id) return;
    // ponytail: store has no deleteDraft — removal is view-only until the
    // integrator adds one; upgrade path: st.deleteDraft(id) here.
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setDraftError(null);
  }

  function handleRetryDraftError(): void {
    const id = selectedIdRef.current;
    const msg = messagesRef.current.find((m) => m.id === id);
    if (!msg) return;
    const plan = lastPlansRef.current[msg.id] ?? planForDispatch(msg);
    void dispatchDraft(plan);
  }

  // ---------- copy / rephrase ----------
  async function handleCopy(): Promise<void> {
    const id = selectedIdRef.current;
    const msg = messagesRef.current.find((m) => m.id === id);
    const draft = id !== null ? draftsRef.current[id] : undefined;
    if (!msg || !draft || draft.status !== "ready") return;
    const plan = planForView(msg, draft);
    const restored = restoreValues(draft.maskedReply, plan.values);
    const tokens = tokensIn(draft.maskedReply);
    const allRestored = tokens.every((t) => plan.values.some((v) => v.placeholder === t));
    const ok = await copyText(restored);
    setCopyNote(
      ok
        ? allRestored
          ? "Copied — real details restored"
          : "Copied — some details kept masked"
        : "Copy failed — clipboard unavailable",
    );
    if (ok && draft.restoredReply !== restored) {
      const updated: Draft = { ...draft, restoredReply: restored };
      setDrafts((prev) => ({ ...prev, [msg.id]: updated }));
      tryStore((st) => st.updateDraft(updated));
    }
  }

  async function handleCopyMasked(): Promise<void> {
    const id = selectedIdRef.current;
    const masked = id !== null ? lastPlansRef.current[id]?.maskedText : undefined;
    if (!masked) return;
    const ok = await copyText(masked);
    setCopyNote(ok ? "Copied masked draft — placeholders not restored" : "Copy failed — clipboard unavailable");
  }

  async function handleRephrase(): Promise<void> {
    const id = selectedIdRef.current;
    const msg = messagesRef.current.find((m) => m.id === id);
    const draft = id !== null ? draftsRef.current[id] : undefined;
    if (!msg || !draft || draft.status !== "ready" || !selectedSentence || rephrasing) return;
    setRephrasing(true);
    setDraftError(null);
    try {
      const s = svc();
      if (!s) throw new Error("Service unavailable — lib wiring pending");
      const res = await s.rephraseSentence(selectedSentence);
      const idx = draft.maskedReply.indexOf(selectedSentence);
      const nextReply =
        idx >= 0
          ? draft.maskedReply.slice(0, idx) +
            res.sentence +
            draft.maskedReply.slice(idx + selectedSentence.length)
          : draft.maskedReply;
      const updated: Draft = { ...draft, maskedReply: nextReply, inferenceSource: res.source };
      setDrafts((prev) => ({ ...prev, [msg.id]: updated }));
      setSelectedSentence(null);
      tryStore((st) => st.updateDraft(updated));
      announce(res.source === "on_device" ? "Sentence rephrased on device" : "Sentence rephrased in cloud");
    } catch (err) {
      setDraftError(errMsg(err));
      announce(undefined, "Rephrase failed");
    } finally {
      setRephrasing(false);
    }
  }

  // ---------- settings ----------
  async function handleClearData(): Promise<void> {
    setConfirm(null);
    try {
      const st = db();
      if (st) await st.clearAll();
    } catch {
      /* proceed with UI reset regardless */
    }
    setMessages([]);
    setRuns({});
    setDrafts({});
    setDepartures({});
    setTriageByMsg({});
    setSelectedId(null);
    setScreenError(null);
    setDraftError(null);
    setCopyNote(null);
    setSelectedSentence(null);
    setShowRestored(false);
    setFirstRunDismissed(false);
    setDevice(null);
    lastPlansRef.current = {};
    const next = { ...DEFAULT_SETTINGS };
    settingsRef.current = next;
    setSettings(next);
    announce("All local data cleared");
  }

  // ---------- global keyboard map (DESIGN §5.2; editable-target guard above) ----------
  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") {
        if (confirm !== null) {
          setConfirm(null);
          e.preventDefault();
        } else if (drawerOpen) {
          setDrawerOpen(false);
          e.preventDefault();
        }
        return;
      }
      if (isEditableTarget(e.target)) return;
      if (confirm !== null || drawerOpen) return;
      if (e.key === "/") {
        e.preventDefault();
        pasteRef.current?.focus();
      } else if (e.key === "?") {
        e.preventDefault();
        setDrawerOpen(true);
      } else if (e.key === "c") {
        const id = selectedIdRef.current;
        const draft = id !== null ? draftsRef.current[id] : undefined;
        if (draft && draft.status === "ready") {
          e.preventDefault();
          void handleCopy();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  });

  // ---------- derived state ----------
  const selected = messages.find((m) => m.id === selectedId) ?? null;
  const run = selected !== null ? (runs[selected.id] ?? null) : null;
  const draft = selected !== null ? (drafts[selected.id] ?? null) : null;
  const triage = selected !== null ? (triageByMsg[selected.id] ?? null) : null;
  const screening = screeningId !== null && screeningId === selected?.id;
  const drafting = draftingId !== null && draftingId === selected?.id;
  const joined = selected !== null ? joinedText(selected) : "";
  const draftReady = draft !== null && draft.status === "ready";

  const screenElapsed = useElapsed(screening);
  const draftElapsed = useElapsed(drafting);
  const downloadElapsed = useElapsed(download.active);

  const runPlan = useMemo(
    () => (selected !== null && run !== null ? planFromRun(run, joined) : null),
    [selected, run, joined],
  );
  const viewPlan = useMemo(
    () => (selected !== null ? planForView(selected, draft) : null),
    [selected, draft, run, joined],
  );

  // badge-source sits on the latest result so the testid stays unique in the DOM
  const draftBadgeActive = draftReady && (run === null || draft.at >= run.at);
  const viewBadgeActive = !draftBadgeActive;

  const restoredPreview =
    draftReady && viewPlan !== null ? restoreValues(draft.maskedReply, viewPlan.values) : null;

  const boardRows = useMemo(() => {
    if (selected === null) return null;
    if (draftReady && viewPlan !== null) return viewPlan.rows;
    return rawOnlyRows(joined);
  }, [selected, draftReady, viewPlan, joined]);

  const maskedState: BoardMaskedState = draft
    ? draft.status === "ready"
      ? "sent"
      : draft.status === "queued_offline"
        ? "queued"
        : "failed"
    : run
      ? "pending"
      : "none";

  const boardCaught = run
    ? run.itemsCaught
    : draftReady && viewPlan !== null
      ? viewPlan.values.length
      : null;
  const boardHidden = runPlan !== null ? runPlan.hiddenCount : 0;
  const boardWords = run
    ? run.wordsReadOnDevice
    : draftReady && viewPlan !== null
      ? viewPlan.wordsOnDevice
      : null;
  const boardTokens = draftReady && viewPlan !== null ? approxTokens(viewPlan.maskedText) : null;

  const viewError = screening ? null : (screenError ?? (selected === null ? bootError : null));
  const viewRetry = screenError !== null ? handleScreen : () => void bootstrap();

  const queuedCount = Object.values(drafts).filter((d) => d.status === "queued_offline").length;

  const historyEntries = useMemo<HistoryEntry[]>(() => {
    const out: HistoryEntry[] = [];
    for (const m of messages) {
      const r = runs[m.id];
      if (r) {
        out.push({
          key: `run-${r.id}`,
          msgId: m.id,
          subject: m.subject,
          at: r.at,
          kind: "screening",
          detail: `${r.itemsCaught} caught`,
          badge: r.limited ? "limited" : r.inferenceSource,
          synthetic: m.synthetic,
        });
      }
      const d = drafts[m.id];
      if (d) {
        out.push({
          key: `draft-${d.id}`,
          msgId: m.id,
          subject: m.subject,
          at: d.at,
          kind: "draft",
          detail:
            d.status === "ready"
              ? "draft ready"
              : d.status === "queued_offline"
                ? "queued offline"
                : d.status === "error"
                  ? "failed"
                  : d.status,
          badge:
            d.status === "queued_offline"
              ? "queued"
              : d.status === "error"
                ? "error"
                : d.inferenceSource,
          synthetic: m.synthetic,
        });
        const dep = departures[d.id];
        if (dep) {
          out.push({
            key: `dep-${dep.draftId}`,
            msgId: m.id,
            subject: m.subject,
            at: dep.at,
            kind: "departure",
            detail: `≈${dep.tokensToCloudApprox} tokens`,
            badge: dep.inferenceSource,
            synthetic: m.synthetic,
          });
        }
      }
    }
    return out.sort((a, b) => b.at - a.at);
  }, [messages, runs, drafts, departures]);

  const anyBanner =
    (!settings.modelInitialized && !firstRunDismissed) ||
    download.active ||
    download.error !== null ||
    !online ||
    (!hasDeviceModelApi && !unsupportedDismissed);

  // ---------- render ----------
  return (
    <div className="pw-app">
      <header className="pw-topbar">
        <span className="pw-wordmark">Postward</span>
        <div className="pw-paste">
          <textarea
            ref={pasteRef}
            className="pw-paste-input"
            data-testid="paste-box"
            aria-label="Paste a message"
            placeholder="Paste a message"
            rows={1}
            value={pasteValue}
            onChange={(e) => setPasteValue(e.target.value)}
          />
          <button
            type="button"
            className="pw-btn pw-btn-primary"
            data-testid="btn-add-message"
            onClick={handleAddMessage}
          >
            Add message
          </button>
        </div>
        <button
          type="button"
          className="pw-iconbtn"
          data-testid="settings-btn"
          aria-label="Open settings"
          aria-haspopup="dialog"
          onClick={() => setDrawerOpen(true)}
        >
          ⚙
        </button>
      </header>

      {anyBanner && (
        <div className="pw-banners">
          {!settings.modelInitialized && !firstRunDismissed && (
            <Banner
              testid="banner-firstrun"
              variant="firstrun"
              icon="ⓘ"
              actions={
                <button
                  type="button"
                  className="pw-btn pw-btn-secondary"
                  onClick={() => setFirstRunDismissed(true)}
                >
                  Got it
                </button>
              }
            >
              <span>
                {SYNTHETIC_DISCLAIMER} First use downloads the on-device model one time (~25s on
                this machine).
              </span>
            </Banner>
          )}
          {download.active && (
            <Banner
              testid="banner-download"
              variant="download"
              icon="⬇"
              actions={
                <button
                  type="button"
                  className="pw-btn pw-btn-secondary"
                  onClick={handleCancelDownload}
                >
                  Cancel
                </button>
              }
            >
              <span>One-time on-device model setup — measured ~25s on this machine.</span>
              {download.progress !== null ? (
                <>
                  <span
                    className="pw-progress"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(download.progress * 100)}
                    data-testid="download-progress"
                  >
                    <span
                      className="pw-progress-fill"
                      style={{ width: `${Math.round(download.progress * 100)}%` }}
                    />
                  </span>
                  <span className="pw-elapsed" aria-hidden="true">
                    {Math.round(download.progress * 100)}%
                  </span>
                </>
              ) : (
                <span className="pw-elapsed" data-testid="download-progress" aria-hidden="true">
                  {downloadElapsed}s elapsed
                </span>
              )}
            </Banner>
          )}
          {download.error !== null && (
            <Banner
              testid="banner-download"
              variant="download"
              icon="⬇"
              actions={
                <button
                  type="button"
                  className="pw-btn pw-btn-secondary"
                  onClick={handleRetryDownload}
                >
                  Retry
                </button>
              }
            >
              Download failed — {download.error}
            </Banner>
          )}
          {!online && (
            <Banner testid="banner-offline" variant="offline" icon="⚠">
              <span>
                Offline — screening on device still works
                {queuedCount > 0 ? `; ${queuedCount} replies queued on device` : "; cloud drafts queue until you are back online"}
              </span>
            </Banner>
          )}
          {!hasDeviceModelApi && !unsupportedDismissed && (
            <Banner
              testid="banner-unsupported"
              variant="unsupported"
              icon="⚠"
              actions={
                <>
                  <button
                    type="button"
                    className="pw-btn pw-btn-secondary"
                    onClick={() => setUnsupportedDismissed(true)}
                  >
                    Continue anyway
                  </button>
                  <button
                    type="button"
                    className="pw-btn pw-btn-secondary"
                    onClick={() => setDrawerOpen(true)}
                  >
                    Open settings
                  </button>
                </>
              }
            >
              <span>
                On-device AI unavailable in this browser — screening is limited to pattern masking;
                cloud features still work.
              </span>
            </Banner>
          )}
        </div>
      )}

      <main className="pw-panes">
        <section className="pw-pane pw-pane-list" aria-label="Messages">
          {boot === "loading" ? (
            <div className="pw-skeleton-wrap" role="status">
              <div className="pw-skeleton" />
              <div className="pw-skeleton" />
              <div className="pw-skeleton" />
              <p className="pw-skeleton-label">Loading…</p>
            </div>
          ) : messages.length === 0 ? (
            <EmptyState
              testid="empty-state"
              glyph="✉"
              title="No messages yet."
              body="Postward screens every support message on this device, masks personal details, and drafts the reply in the cloud — real values are restored only on copy."
              actions={[
                { label: "Paste a message", onClick: focusPaste },
                {
                  label: "Load demo six (synthetic)",
                  onClick: handleLoadDemo,
                  primary: true,
                  testid: "btn-load-demo",
                },
              ]}
            />
          ) : (
            <MessageList
              messages={messages}
              selectedId={selectedId}
              screeningId={screeningId}
              runs={runs}
              drafts={drafts}
              onSelect={handleSelect}
            />
          )}
          {boot === "ready" && (
            <HistoryList
              entries={historyEntries}
              open={historyOpen}
              onToggle={() => setHistoryOpen((o) => !o)}
              onSelect={handleSelect}
            />
          )}
        </section>

        <section className="pw-pane pw-pane-view" aria-label="Selected message">
          <MessageView
            msg={selected}
            run={run}
            triage={triage}
            screening={screening}
            elapsedSec={screenElapsed}
            error={viewError}
            onRetryError={viewRetry}
            hasReadyDraft={draftReady}
            badgeActive={viewBadgeActive}
            onScreen={handleScreen}
            onDraft={requestDraft}
            onCopyDraft={() => void handleCopy()}
            onFocusPaste={focusPaste}
          />
        </section>

        <section className="pw-pane pw-pane-right" aria-label="Departure board and draft">
          <div className="pw-board-wrap">
            <DepartureBoard
              hasMessage={selected !== null}
              rows={boardRows}
              maskedState={maskedState}
              maskedRows={draftReady && viewPlan !== null ? viewPlan.rows : null}
              gateOnAtDispatch={draft !== null ? draft.gateOn : null}
              caught={boardCaught}
              hiddenCount={boardHidden}
              words={boardWords}
              tokens={boardTokens}
              screenError={screenError}
              onTurnGateOn={() => setDrawerOpen(true)}
              onRetryScreen={handleScreen}
            />
          </div>
          <div className="pw-draft-wrap">
            <DraftPane
              hasMessage={selected !== null}
              draft={draft}
              drafting={drafting}
              elapsedSec={draftElapsed}
              error={draftError}
              maskedText={
                selected !== null ? (lastPlansRef.current[selected.id]?.maskedText ?? null) : null
              }
              restoredText={restoredPreview}
              showRestored={showRestored}
              onToggleRestored={() => setShowRestored((s) => !s)}
              selectedSentence={selectedSentence}
              onSelectSentence={setSelectedSentence}
              badgeActive={draftBadgeActive}
              rephrasing={rephrasing}
              copyNote={copyNote}
              onCopy={() => void handleCopy()}
              onCopyMasked={() => void handleCopyMasked()}
              onRephrase={() => void handleRephrase()}
              onRetryError={handleRetryDraftError}
              onRetryQueued={() => void handleRetryQueued()}
              onDeleteQueued={handleDeleteQueued}
            />
          </div>
        </section>
      </main>

      <SettingsDrawer
        open={drawerOpen}
        settings={settings}
        device={device}
        downloadActive={download.active}
        downloadProgress={download.progress}
        chromeVersion={chromeVersion}
        onGateToggle={(next) => updateSettings({ gateOn: next })}
        onClearData={() => setConfirm({ kind: "clear-data" })}
        onClose={() => setDrawerOpen(false)}
      />

      <ConfirmDialog
        open={confirm?.kind === "send-masked"}
        testid="confirm-dialog"
        title="Send masked text to cloud?"
        body="Masked text (pattern masks only) will be sent to cloud. Send?"
        confirmLabel="Send"
        cancelLabel="Cancel"
        confirmTestid="confirm-send"
        cancelTestid="confirm-cancel"
        onConfirm={() => {
          if (confirm?.kind === "send-masked") void dispatchDraft(confirm.plan);
        }}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm?.kind === "clear-data"}
        testid="confirm-clear"
        title="Clear all local data?"
        body="Messages, screening runs, drafts, departures and settings stored on this device will be deleted. This cannot be undone."
        confirmLabel="Clear"
        cancelLabel="Cancel"
        confirmTestid="confirm-clear-yes"
        cancelTestid="confirm-clear-no"
        danger
        onConfirm={() => void handleClearData()}
        onCancel={() => setConfirm(null)}
      />

      <div className="pw-visually-hidden" aria-live="polite">
        {politeMsg}
      </div>
      <div className="pw-visually-hidden" role="alert">
        {assertiveMsg}
      </div>
    </div>
  );
}
