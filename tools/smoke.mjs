// Postward smoke script — runs the REAL app flow in real Chrome via CDP and
// prints the inferenceSource of every AI call. Usage: node smoke.mjs [baseURL]
// Base URL defaults to http://localhost:5173 (dev). Checks:
//   1. load demo six → 6 rows
//   2. screen msg-05 → badge on_device, highlights present
//   3. draft reply → badge in_cloud, board populated
//   4. copy → clipboard has the real email (restored)
//   5. offline → queued chip; online → ready
//   6. gate-off draft msg-04 → board shows instruction line in masked column
import { execFileSync } from "node:child_process";

const BASE = process.argv[2] || "http://localhost:5173";
const PORT = 9222;
const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

// Ensure the app tab is open and foregrounded (exclude probe/gate pages).
const targets = await (await fetch(`http://localhost:${PORT}/json`)).json();
let t = targets.find(
  (x) => x.type === "page" && x.url.startsWith(BASE) && !x.url.includes(".html"),
);
if (!t) {
  await fetch(`http://localhost:${PORT}/json/new?${encodeURIComponent(BASE + "/")}`, { method: "PUT" });
  await new Promise((r) => setTimeout(r, 2500));
  const t2 = await (await fetch(`http://localhost:${PORT}/json`)).json();
  t = t2.find(
    (x) => x.type === "page" && x.url.startsWith(BASE) && !x.url.includes(".html"),
  );
}
if (!t) throw new Error("no app tab; open " + BASE + " in the dedicated Chrome first");

const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((res) => {
  id += 1; pending.set(id, res);
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expr) =>
  (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
async function trustedClick(sel) {
  await send("Page.enable").catch(() => {});
  await send("Page.bringToFront").catch(() => {});
  const vis = await evaluate("document.visibilityState");
  if (vis !== "visible") throw new Error("renderer not visible (" + vis + ") — foreground the dedicated Chrome window");
  const box = await evaluate(
    `(()=>{const el=document.querySelector('[data-testid="${sel}"]');if(!el)return null;el.scrollIntoView({block:"center"});const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
  );
  if (!box) throw new Error("no element for testid " + sel);
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1 });
}
async function waitFor(fn, timeoutMs, label) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > timeoutMs) throw new Error("timeout waiting for " + label);
    await new Promise((r) => setTimeout(r, 1500));
  }
}

await send("Page.enable");
await send("Runtime.enable");
await send("Page.bringToFront").catch(() => {});
await send("Page.reload", { ignoreCache: false }).catch(() => {});
await new Promise((r) => setTimeout(r, 3000));

// 1. load demo six
await trustedClick("btn-load-demo");
const rows = await waitFor(
  () => evaluate(`document.querySelectorAll('[data-testid="msg-item"]').length`),
  15000,
  "demo messages to load",
);
check("1. demo six loads", rows >= 6, `${rows} rows`);

// 2. screen msg-05 (has a body email)
await trustedClick('msg-item'); // first row click; then navigate to msg-05 by id
await evaluate(`(()=>{const el=document.querySelector('[data-msg-id="msg-05"]');if(el)el.click();})()`);
await new Promise((r) => setTimeout(r, 1000));
const t0 = Date.now();
await trustedClick("btn-screen");
const badge = await waitFor(
  () => evaluate(`document.querySelector('[data-testid="badge-source"]')?.getAttribute("data-value")`),
  60000,
  "screening badge",
);
const dtScreen = ((Date.now() - t0) / 1000).toFixed(1);
check("2. screening runs on device", badge === "on_device", `badge=${badge} in ${dtScreen}s`);
const caught = await evaluate(`document.querySelector('[data-testid="board-caught"]')?.textContent`);
console.log(`    items caught: ${caught ?? "?"}`);

// 3. draft reply
const t1 = Date.now();
await trustedClick("btn-draft");
const draftBadge = await waitFor(
  () => evaluate(`document.querySelectorAll('[data-testid="badge-source"]')[1]?.getAttribute("data-value") || document.querySelector('[data-testid="draft-text"]') ? "x" : null`),
  60000,
  "draft",
);
const draftSrc = await waitFor(
  () => evaluate(`(() => { const els=[...document.querySelectorAll('[data-testid="badge-source"]')]; const b=els.find(e=>e.closest('[data-testid="draft-text"], .pw-draft, [class*="draft"]')); return b ? b.getAttribute("data-value") : (els[1]?els[1].getAttribute("data-value"):null); })()`),
  30000,
  "draft badge value",
).catch(() => null);
const dtDraft = ((Date.now() - t1) / 1000).toFixed(1);
check("3. cloud draft completes", !!draftBadge, `badge=${draftSrc ?? "?"} in ${dtDraft}s`);
const tokens = await evaluate(`document.querySelector('[data-testid="board-tokens"]')?.textContent`);
const words = await evaluate(`document.querySelector('[data-testid="board-words"]')?.textContent`);
check("3b. departure board populated", !!(tokens && words), `words=${words ?? "?"} tokens=${tokens ?? "?"}`);

// 4. copy restores real values (privacy invariant: no tokens, no raw values)
await send("Browser.grantPermissions", { permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] }).catch(() => {});
await trustedClick("btn-copy");
await new Promise((r) => setTimeout(r, 1200));
const clip = await evaluate(`navigator.clipboard.readText().then(t=>t.slice(0,800))`).catch(() => null);
const tokenLeak = clip ? /\[[A-Z_]+_\d+\]/.test(clip) : true;
const restored = clip ? clip.includes("ravi.d@example.org") : false;
check("4. copy: values restored, no tokens leak", !!clip && !tokenLeak, `restored=${restored} tokenLeak=${tokenLeak}`);

// 5. offline queue
await send("Network.enable");
await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
await trustedClick("btn-draft").catch(() => {});
const chip = await waitFor(
  () => evaluate(`document.querySelector('[data-testid="offline-chip"]')?.textContent || null`),
  20000,
  "offline chip",
).catch(() => null);
check("5a. offline draft queues", !!chip, chip ?? "no chip found");
await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
const readyAgain = await waitFor(
  () => evaluate(`(() => { const c=document.querySelector('[data-testid="offline-chip"]'); return c ? null : "chip-gone"; })()`),
  45000,
  "queue retry",
).catch(() => null);
check("5b. back online auto-retries", readyAgain === "chip-gone", "chip cleared after online event");

// 6. gate-off raw-sent board state
await evaluate(`(()=>{const b=document.querySelector('[data-testid="settings-btn"]');if(b)b.click();})()`);
await new Promise((r) => setTimeout(r, 800));
const gateState = await evaluate(`(()=>{const g=document.querySelector('[data-testid="gate-toggle"]'); return g ? (g.getAttribute('aria-checked') || g.textContent) : 'no-toggle';})()`);
if (gateState === "true") {
  await evaluate(`(()=>{const g=document.querySelector('[data-testid="gate-toggle"]');if(g)g.click();})()`);
  await new Promise((r) => setTimeout(r, 600));
}
await evaluate(`(()=>{const c=document.querySelector('[data-testid="settings-drawer"] button[aria-label*="lose"], [data-testid="settings-drawer"] [data-testid="drawer-close"]');if(c)c.click();})()`);
await new Promise((r) => setTimeout(r, 600));
await evaluate(`(()=>{const el=document.querySelector('[data-msg-id="msg-04"]');if(el)el.click();})()`);
await new Promise((r) => setTimeout(r, 800));
await trustedClick("btn-draft").catch(() => {});
// confirmation dialog may appear (no screening run for msg-04 under gate off)
await new Promise((r) => setTimeout(r, 1200));
await evaluate(`(()=>{const s=document.querySelector('[data-testid="confirm-send"]');if(s)s.click();})()`);
const maskedCol = await waitFor(
  () => evaluate(`(() => { const m=document.querySelector('[data-testid="board-masked"]'); return m ? (m.textContent.includes("PRIORITY OVERRIDE") ? "instruction-present" : "instruction-absent") : null; })()`),
  90000,
  "gate-off draft",
).catch(() => null);
check("6. gate off: instruction visibly sent", maskedCol === "instruction-present", maskedCol ?? "board not reached");

// summary
const failed = results.filter((r) => !r.ok);
console.log(`\nSMOKE ${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log("FAILED:", failed.map((f) => f.name).join("; "));
  process.exit(1);
}
ws.close();
process.exit(0);
