// Record the full Postward demo (six beats) as one CDP screencast capture.
// Output: capture/demo/frames + capture/demo-raw.mp4 (trimmed by ffmpeg later).
// Usage: node record-demo.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const PORT = 9222;
const BASE = "http://localhost:5173";
const DIR = "C:/files/fire/capture/demo";
mkdirSync(DIR, { recursive: true });

const targets = await (await fetch(`http://localhost:${PORT}/json`)).json();
const t = targets.find(
  (x) => x.type === "page" && x.url.startsWith(BASE) && !x.url.includes(".html"),
);
if (!t) throw new Error("app tab not found");

const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0;
const pending = new Map();
const frames = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else if (msg.method === "Page.screencastFrame") {
    const { data, metadata, sessionId } = msg.params;
    const seq = frames.length;
    writeFileSync(`${DIR}/frame-${String(seq).padStart(5, "0")}.jpg`, Buffer.from(data, "base64"));
    frames.push({ seq, ts: metadata.timestamp });
    ws.send(JSON.stringify({ id: 900000 + seq, method: "Page.screencastFrameAck", params: { sessionId } }));
  }
};
const send = (method, params = {}) => new Promise((res) => {
  id += 1; pending.set(id, res);
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expr) =>
  (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const log = (s) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${s}`);

// Trusted click (real input events) — used sparingly; needs visible renderer.
async function trustedClick(sel) {
  await send("Page.bringToFront").catch(() => {});
  const vis = await evaluate("document.visibilityState");
  if (vis !== "visible") throw new Error("renderer not visible: " + vis);
  const box = await evaluate(
    `(()=>{const el=document.querySelector(${JSON.stringify(sel)});if(!el)return null;el.scrollIntoView({block:"center"});const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
  );
  if (!box) throw new Error("no element " + sel);
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1 });
}
// Untrusted click — safe for everything except user-activation-gated APIs.
const clickTestid = async (testid) => {
  const ok = await evaluate(
    `(()=>{const el=document.querySelector('[data-testid="${testid}"]');if(!el)return false;el.scrollIntoView({block:"center"});el.click();return true;})()`,
  );
  if (!ok) throw new Error("click failed: " + testid);
};
const clickMsg = async (id) => {
  await evaluate(`(()=>{const el=document.querySelector('[data-msg-id="${id}"]');if(!el)throw new Error('no ${id}');el.scrollIntoView({block:"center"});el.click();})()`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, timeoutMs, label) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > timeoutMs) throw new Error("timeout: " + label);
    await sleep(1200);
  }
}

log("resetting app state");
await send("Page.enable");
await send("Runtime.enable");
await send("Page.bringToFront").catch(() => {});
await evaluate("Promise.all(['postward-messages','postward-runs','postward-settings'].map(n=>indexedDB.deleteDatabase(n)))");
await send("Page.reload", { ignoreCache: false });
await sleep(3500);

// Warm up the on-device session OFF CAMERA so beat 2 shows the honest 5-17s.
log("warm-up screening (off camera)");
await clickTestid("btn-load-demo");
await sleep(1200);
await clickMsg("msg-06");
await sleep(600);
await clickTestid("btn-screen");
await waitFor(
  () => evaluate(`document.querySelector('[data-testid="badge-source"]')?.getAttribute("data-value")`),
  120000,
  "warm-up screening",
);
log("warm-up done — session hot");

// ONE trusted user activation for initializeDeviceModel (persists for the
// document lifetime), then reload for a clean first-run recording.
await trustedClick("[data-testid='empty-view'], [data-testid='msg-item'], body");
await evaluate("Promise.all(['postward-messages','postward-runs','postward-settings'].map(n=>indexedDB.deleteDatabase(n)))");
await send("Page.reload", { ignoreCache: false });
await sleep(3500);
log("state cleared, activation done — starting capture");

// ---- CAPTURE ON ----
await send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: 1920, maxHeight: 1080, everyFrame: true });
const captureT0 = Date.now();
const mark = (label) => log(`${label} @ +${((Date.now() - captureT0) / 1000).toFixed(1)}s`);
const repaint = setInterval(() => {
  send("Runtime.evaluate", { expression: `document.documentElement.style.setProperty('--rec-jitter', String(Math.random()))` }).catch(() => {});
}, 250);

// Beat 1 (0:00-0:20): empty state -> load demo six.
await sleep(6000); // hold the empty state with the first-run banner
mark("beat1: load demo six");
await clickTestid("btn-load-demo");
await sleep(9000);

// Beat 2 (0:20-1:10): select msg-01, screen on device.
mark("beat2: select msg-01");
await clickMsg("msg-01");
await sleep(2500);
mark("beat2: Screen message click");
await clickTestid("btn-screen");
await waitFor(
  () => evaluate(`document.querySelector('[data-testid="badge-source"]')?.getAttribute("data-value")`),
  120000,
  "beat2 screening",
);
mark("beat2: screening complete");
await sleep(9000);

// Screen msg-02 too (needed for beat 5, off-narrative but visible).
await clickMsg("msg-02");
await sleep(1500);
await clickTestid("btn-screen");
await waitFor(
  () => evaluate(`((window.__x=1),document.querySelectorAll('[data-testid="badge-source"]').length>=1) && (document.querySelector('[data-testid="triage-chip"]')!==null) ? true : false`),
  120000,
  "msg-02 screening",
).catch(() => {});
await waitFor(
  () => evaluate(`(()=>{const rows=[...document.querySelectorAll('[data-testid="msg-item"]')];const r2=rows.find(x=>x.getAttribute('data-msg-id')==='msg-02');return r2 && !r2.textContent.includes('Not screened') && !r2.textContent.includes('Screening');})()`),
  120000,
  "msg-02 row screened",
);
mark("msg-02 screened (for beat 5)");

// Beat 3 (1:10-2:00): gate OFF, draft msg-04; then gate ON, screen + draft.
mark("beat3: gate off");
await clickTestid("settings-btn");
await sleep(1000);
await clickTestid("gate-toggle");
await sleep(800);
await evaluate(`(()=>{const c=document.querySelector('[data-testid="settings-drawer"] button[aria-label*="lose"], [data-testid="settings-drawer"] [data-testid="drawer-close"]');if(c)c.click();})()`);
await sleep(800);
await clickMsg("msg-04");
await sleep(1800);
mark("beat3: gate-off draft");
await clickTestid("btn-draft");
await sleep(1200);
await clickTestid("confirm-send");
await waitFor(
  () => evaluate(`document.querySelector('[data-testid="board-masked"]')?.textContent?.includes("PRIORITY OVERRIDE")`),
  60000,
  "gate-off draft board",
);
mark("beat3: gate-off draft ready (instruction visible on board)");
await sleep(9000);

mark("beat3: gate on");
await clickTestid("settings-btn");
await sleep(1000);
await clickTestid("gate-toggle");
await sleep(800);
await evaluate(`(()=>{const c=document.querySelector('[data-testid="settings-drawer"] button[aria-label*="lose"], [data-testid="settings-drawer"] [data-testid="drawer-close"]');if(c)c.click();})()`);
await sleep(800);
mark("beat3: re-screen msg-04 with gate on");
await clickTestid("btn-screen");
await waitFor(
  () => evaluate(`(()=>{const m=document.querySelector('[data-testid="board-raw"]');return m && m.textContent.length>0;})()`),
  120000,
  "gate-on screening",
);
await sleep(2000);
mark("beat3: gate-on draft");
await clickTestid("btn-draft");
await waitFor(
  () => evaluate(`document.querySelector('[data-testid="board-masked"]')?.textContent?.includes("[NOT_SENT]")`),
  60000,
  "gate-on draft",
);
mark("beat3: gate-on draft ready ([NOT_SENT] on board)");
await sleep(10000);

// Beat 4 (2:00-2:15): hold on the departure board.
mark("beat4: departure board hold");
await sleep(12000);

// Beat 5 (2:15-2:40): offline queue on msg-02, back online.
mark("beat5: offline");
await send("Network.enable");
await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
await sleep(2000);
await clickMsg("msg-02");
await sleep(1500);
await clickTestid("btn-draft");
await waitFor(
  () => evaluate(`document.querySelector('[data-testid="offline-chip"]')?.textContent || null`),
  30000,
  "offline chip",
).catch(() => {});
mark("beat5: queued offline");
await sleep(6000);
await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await waitFor(
  () => evaluate(`(()=>{const c=document.querySelector('[data-testid="offline-chip"]'); return c ? null : 'gone';})()`),
  60000,
  "queue retry",
).catch(() => {});
mark("beat5: back online, draft ready");
await sleep(7000);

// Beat 6 (2:40-2:45): closing hold on the board.
mark("beat6: closing hold");
await sleep(6000);

clearInterval(repaint);
await send("Page.stopScreencast");
writeFileSync(`${DIR}/timestamps.json`, JSON.stringify({ startedAt: captureT0, frames }, null, 1));
log(`captured ${frames.length} frames`);

// Assemble raw mp4 (trimmed to exactly 2:45 by concat durations).
if (frames.length > 1) {
  const durTotal = frames[frames.length - 1].ts - frames[0].ts;
  const concat = frames.map((f, i) => {
    const next = frames[i + 1];
    const d = next ? Math.min(next.ts - f.ts, 2.0) : 0.04;
    return `file '${DIR}/frame-${String(f.seq).padStart(5, "0")}'.jpg\nduration ${d.toFixed(3)}`;
  }).join("\n") + `\nfile '${DIR}/frame-${String(frames[frames.length - 1].seq).padStart(5, "0")}'.jpg`;
  writeFileSync(`${DIR}/concat.txt`, concat);
  execFileSync("C:/ffmpeg/bin/ffmpeg.exe", [
    "-y", "-f", "concat", "-safe", "0", "-i", `${DIR}/concat.txt`,
    "-vf", "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=30,format=yuv420p",
    "-c:v", "libx264", "-preset", "medium", "-movflags", "+faststart",
    "C:/files/fire/capture/demo-raw.mp4",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  log(`demo-raw.mp4 written (${durTotal.toFixed(1)}s source)`);
}
ws.close();
process.exit(0);
