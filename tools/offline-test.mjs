// Offline behaviour test on the probe page:
// 1. emulate offline, click cloud probe -> expect clean error, no hang
// 2. back online, click cloud probe -> expect success
// Evidence -> evidence/offline-behaviour.md source of truth.
const PORT = 9222;
const targets = await (await fetch(`http://localhost:${PORT}/json`)).json();
const t = targets.find((x) => x.type === "page" && x.url.includes("probe.html"));
if (!t) throw new Error("probe tab not found");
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
  (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }))
    .result?.result?.value;
const click = async (sel) => {
  await send("Page.bringToFront").catch(() => {});
  const vis = await evaluate("document.visibilityState");
  if (vis !== "visible") throw new Error("renderer not visible: " + vis);
  const box = await evaluate(
    `(()=>{const el=document.querySelector('${sel}');const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
  );
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1 });
};

await send("Page.enable");
await send("Runtime.enable");

console.log("--- going offline ---");
await send("Network.enable");
await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
const vis1 = await evaluate("navigator.onLine");
console.log("navigator.onLine (should be false):", vis1);
await click("#probe-cloud");
await new Promise((r) => setTimeout(r, 20000));
const offlineResult = await evaluate("JSON.stringify((window.__PROBE_RESULT__||{}).cloud||'pending')");
console.log("OFFLINE cloud probe:", offlineResult);

console.log("--- back online ---");
await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await new Promise((r) => setTimeout(r, 3000));
await click("#probe-cloud");
await new Promise((r) => setTimeout(r, 20000));
const onlineResult = await evaluate("JSON.stringify((window.__PROBE_RESULT__||{}).cloud||'pending')");
console.log("ONLINE cloud probe:", onlineResult);

// Optional: on-device probe while offline (run after model downloaded).
const avail = await evaluate("String(LanguageModel.availability())");
console.log("availability:", avail);
if (avail === "available") {
  console.log("--- offline on-device probe ---");
  await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await click("#probe-device");
  await new Promise((r) => setTimeout(r, 30000));
  const deviceOffline = await evaluate("JSON.stringify((window.__PROBE_RESULT__||{}).device||'pending')");
  console.log("OFFLINE on-device probe:", deviceOffline);
  await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
}
ws.close();
process.exit(0);
