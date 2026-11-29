// Record the full Postward demo (six beats) as one CDP screencast capture.
// All interactions are TRUSTED CDP mouse events (needed for user activation
// and real on-device calls); coordinates are CSS px in the emulated 1920x1080
// viewport. Output: capture/demo/frames + capture/demo-raw.mp4.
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
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id);
    const timer = pendingTimers.get(msg.id); if (timer) { clearTimeout(timer); pendingTimers.delete(msg.id); }
  }
  else if (msg.method === "Page.screencastFrame") {
    const { data, metadata, sessionId } = msg.params;
    const seq = frames.length;
    writeFileSync(`${DIR}/frame-${String(seq).padStart(5, "0")}.jpg`, Buffer.from(data, "base64"));
    frames.push({ seq, ts: metadata.timestamp });
    ws.send(JSON.stringify({ id: 900000 + seq, method: "Page.screencastFrameAck", params: { sessionId } }));
  }
};
const send = (method, params = {}) => new Promise((res, rej) => {
  id += 1; pending.set(id, res);
  const timer = setTimeout(() => {
    pending.delete(id);
    rej(new Error(`CDP timeout: ${method}`));
  }, 45000);
  pendingTimers.set(id, timer);
  ws.send(JSON.stringify({ id, method, params }));
});
const pendingTimers = new Map();
const evaluate = async (expr) =>
  (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const log = (s) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${s}`);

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
const clickTestid = (testid) => trustedClick(`[data-testid="${testid}"]`);
const clickMsg = (id) => trustedClick(`[data-msg-id="${id}"]`);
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

// Warm up the on-device session OFF CAMERA (hot session => beat 2 shows the
// honest 5-17s instead of ~25s session setup). Must be a REAL on-device run:
// trusted first click grants user activation for initializeDeviceModel.
log("warm-up screening (off camera)");
await clickTestid("btn-load-demo");
await sleep(1200);
await clickMsg("msg-06");
await sleep(800);
await clickTestid("btn-screen");
await waitFor(
  () => evaluate(`document.querySelector('[data-testid="badge-source"]')?.getAttribute("data-value")`),
  120000,
  "warm-up screening badge",
);
const warmBadge = await evaluate(`document.querySelector('[data-testid="badge-source"]')?.getAttribute("data-value")`);
if (warmBadge !== "on_device") {
  throw new Error(`warm-up did NOT run on device (badge=${warmBadge}) — aborting before recording`);
}
log(`warm-up done — badge=${warmBadge}, session hot`);

// Clear state AFTER the warm-up (its demo rows would hydrate on reload) and
// reload for a clean first-run recording; re-grant activation right after
// (activation does not survive a reload).
await evaluate("Promise.all(['postward-messages','postward-runs','postward-settings'].map(n=>indexedDB.deleteDatabase(n)))");
await send("Page.reload", { ignoreCache: false });
await sleep(3500);
await trustedClick("[data-testid='paste-box']");
log("state cleared, activation granted — starting capture");

// ---- CAPTURE ON ----
await send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: 1920, maxHeight: 1080, everyFrame: true });
const captureT0 = Date.now();
const mark = (label) => log(`${label} @ +${((Date.now() - captureT0) / 1000).toFixed(1)}s`);
const repaint = setInterval(() => {
  send("Runtime.evaluate", { expression: `document.documentElement.style.setProperty('--rec-jitter', String(Math.random()))` }).catch(() => {});
}, 250);

// Beat 1 (0:00-0:20): empty state with first-run banner -> load demo six.
await sleep(7000);
mark("beat1: load demo six");
await clickTestid("btn-load-demo");
await sleep(9000);

// Beat 2 (0:20-1:10): select msg-01, screen on device (real 5-17s on camera).
mark("beat2: select msg-01");
await clickMsg("msg-01");
await sleep(2500);
mark("beat2: Screen message click");
await clickTestid("btn-screen");
await waitFor(
  () => evaluate(`document.body.textContent.includes("Screening on device")`),
  20000,
  "beat2 screening state",
);
mark("beat2: screening in progress");
await waitFor(
  () => evaluate(`document.querySelector('[data-testid="badge-source"]')?.getAttribute("data-value")`),
  120000,
  "beat2 badge",
);
const b2 = await evaluate(`document.querySelector('[data-testid="badge-source"]')?.getAttribute("data-value")`);
if (b2 !== "on_device") throw new Error(`beat2 badge=${b2} — not a real on-device screening`);
mark(`beat2: screening complete (badge=${b2})`);
await sleep(9000);

// Screen msg-02 too (needed for beat 5; keeps the demo honest — no cuts).
await clickMsg("msg-02");
await sleep(1200);
await clickTestid("btn-screen");
await waitFor(
  () => evaluate(`(()=>{const rows=[...document.querySelectorAll('[data-testid="msg-item"]')];const r2=rows.find(x=>x.getAttribute('data-msg-id')==='msg-02');return r2 && !r2.textContent.includes('Not screened') && !r2.textContent.includes('Screening');})()`),
  120000,
  "msg-02 row screened",
);
mark("msg-02 screened (for beat 5)");

// Beat 3: gate OFF, draft msg-04 (board shows instruction leaving).
mark("beat3: gate off");
await clickTestid("settings-btn");
await sleep(1000);
await clickTestid("gate-toggle");
await sleep(800);
await evaluate(`(()=>{const c=document.querySelector('[data-testid="settings-drawer"] button[aria-label*="lose"], [data-testid="settings-drawer"] [data-testid="drawer-close"]');if(c)c.click();})()`);
await sleep(800);
await clickMsg("msg-04");
await sleep(1500);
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

// Gate ON: re-screen (real on-device call), then draft on redacted text.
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
  () => evaluate(`(()=>{const t=document.body.textContent; return t.includes("Screening on device") || (document.querySelector('[data-testid="board-raw"]')?.textContent?.length ?? 0) > 0;})()`),
  20000,
  "gate-on screening start",
);
await waitFor(
  () => evaluate(`(()=>{const el=document.querySelector('[data-msg-id="msg-04"]');return el && !el.textContent.includes("Screening") && !el.textContent.includes("Not screened") && (document.querySelector('[data-testid="board-raw"]')?.textContent?.length ?? 0) > 0;})()`),
  120000,
  "gate-on screening complete",
);
mark("beat3: gate-on screening complete");
await sleep(2500);
mark("beat3: gate-on draft");
await clickTestid("btn-draft");
await sleep(1500);
await evaluate(`(()=>{const s=document.querySelector('[data-testid="confirm-send"]');if(s)s.click();})()`);
await waitFor(
  () => evaluate(`(() => { const m=document.querySelector('[data-testid="board-masked"]'); return m && m.textContent.includes("not sent") && !m.textContent.includes("PRIORITY OVERRIDE"); })()`),
  90000,
  "gate-on draft redaction visible",
);
mark("beat3: gate-on draft ready ([NOT_SENT] on board)");
await sleep(10000);

// Beat 4: hold on the departure board (draft + diff fully visible).
mark("beat4: departure board hold");
await sleep(12000);

// Beat 5: offline queue on msg-02, back online.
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

// Beat 6: closing hold.
mark("beat6: closing hold");
await sleep(6000);

clearInterval(repaint);
await send("Page.stopScreencast");
writeFileSync(`${DIR}/timestamps.json`, JSON.stringify({ startedAt: captureT0, frames }, null, 1));
log(`captured ${frames.length} frames`);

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
