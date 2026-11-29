// Probe page: verifies on-device + cloud inference through Firebase AI Logic.
// Automation reads window.__PROBE_RESULT__ and the rendered log.
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai";
import { getFirebaseApp } from "./fb";

declare global {
  interface Window {
    __PROBE_RESULT__?: Record<string, unknown>;
  }
}

const logEl = document.createElement("pre");
logEl.id = "probe-log";
document.body.appendChild(logEl);
const lines: string[] = [];
function log(s: string) {
  lines.push(`${new Date().toISOString()} ${s}`);
  logEl.textContent = lines.join("\n");
  console.log("[probe]", s);
  window.__PROBE_RESULT__ = { log: lines.join("\n") };
}

const btnBar = document.createElement("div");
btnBar.innerHTML = `
  <button id="probe-availability">1. availability()</button>
  <button id="probe-download">2. initializeDeviceModel()</button>
  <button id="probe-cloud">3. Cloud probe</button>
  <button id="probe-device">4. On-device probe</button>
`;
document.body.prepend(btnBar);

const app = getFirebaseApp();
const ai = getAI(app, { backend: new GoogleAIBackend() });

// One instance per mode — mirrors the routing table of the real app.
const cloudModel = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_IN_CLOUD,
  inCloudParams: { model: "gemini-3.5-flash-lite" },
});
const deviceModel = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_ON_DEVICE,
  onDeviceParams: {
    createOptions: {
      expectedInputs: [{ type: "text", languages: ["en"] }],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
    },
  },
});

function set(key: string, value: unknown) {
  window.__PROBE_RESULT__ = {
    ...(window.__PROBE_RESULT__ ?? {}),
    [key]: value,
    log: lines.join("\n"),
  };
}

document.getElementById("probe-availability")!.addEventListener("click", async () => {
  const lm = (window as unknown as { LanguageModel?: { availability: () => Promise<string> } }).LanguageModel;
  if (!lm) {
    log("LanguageModel: NOT PRESENT in this browser");
    set("availability", "absent");
    return;
  }
  const a = await lm.availability();
  log(`LanguageModel.availability() = ${a}`);
  set("availability", a);
});

document.getElementById("probe-download")!.addEventListener("click", async () => {
  log("initializeDeviceModel() starting (user gesture ok)...");
  try {
    deviceModel.initializeDeviceModel((val: number) => {
      log(`Download progress: ${Math.round(val * 10000) / 100}%`);
      set("downloadProgress", val);
    });
    log("initializeDeviceModel() registered");
    set("downloadStarted", true);
  } catch (e) {
    log(`initializeDeviceModel ERROR: ${String(e)}`);
    set("downloadStarted", false);
    set("downloadError", String(e));
  }
});

document.getElementById("probe-cloud")!.addEventListener("click", async () => {
  const t0 = performance.now();
  try {
    const result = await cloudModel.generateContent(
      "Reply with exactly the word PONG and nothing else."
    );
    const dt = Math.round(performance.now() - t0);
    const src = result.response.inferenceSource;
    const text = result.response.text();
    log(`CLOUD OK in ${dt}ms source=${src} text=${JSON.stringify(text.slice(0, 80))}`);
    set("cloud", { ok: true, latencyMs: dt, source: src, text });
  } catch (e) {
    log(`CLOUD ERROR: ${String(e)}`);
    set("cloud", { ok: false, error: String(e), latencyMs: Math.round(performance.now() - t0) });
  }
});

document.getElementById("probe-device")!.addEventListener("click", async () => {
  const t0 = performance.now();
  try {
    const result = await deviceModel.generateContent(
      "Reply with exactly the word PONG and nothing else."
    );
    const dt = Math.round(performance.now() - t0);
    const src = result.response.inferenceSource;
    const text = result.response.text();
    log(`ON-DEVICE OK in ${dt}ms source=${src} text=${JSON.stringify(text.slice(0, 80))}`);
    set("device", { ok: true, latencyMs: dt, source: src, text });
  } catch (e) {
    log(`ON-DEVICE ERROR: ${String(e)}`);
    set("device", { ok: false, error: String(e), latencyMs: Math.round(performance.now() - t0) });
  }
});

log("probe page loaded, firebase initialised");
