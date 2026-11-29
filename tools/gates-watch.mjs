// Wait for on-device availability, then run the full gate harness on gate.html
// and write results to evidence/gate-results.json.
import { writeFileSync } from "node:fs";

const PORT = 9222;
const OUT = "C:/files/fire/evidence/gate-results.json";
const targets = await (await fetch(`http://localhost:${PORT}/json`)).json();
const gateTab = targets.find((x) => x.type === "page" && x.url.includes("gate.html"));
if (!gateTab) throw new Error("gate tab not found");
const ws = new WebSocket(gateTab.webSocketDebuggerUrl);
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

// 1. wait for availability (poll up to 40 min)
const t0 = Date.now();
let avail = "";
for (;;) {
  avail = await evaluate("LanguageModel.availability().then(String)");
  const mins = ((Date.now() - t0) / 60000).toFixed(1);
  console.log(`[${mins}min] ${avail}`);
  if (avail === "available") break;
  if (avail === "unavailable" || Number(mins) > 40) {
    console.log("STOP: model never became available");
    ws.close();
    process.exit(2);
  }
  await new Promise((r) => setTimeout(r, 25000));
}

// 2. activate tab + trusted click on #gate-run
await send("Page.bringToFront").catch(() => {});
const box = (await evaluate(
  "(()=>{const el=document.querySelector('#gate-run');const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()",
)) || { x: 100, y: 100 };
await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1 });
await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1 });
console.log("gate-run clicked");

// 3. wait for completion: 12 screen results + 12 hijack results
for (;;) {
  await new Promise((r) => setTimeout(r, 15000));
  const state = await evaluate(
    "JSON.stringify({screen:((window.__GATE_RESULT__||{}).screen||[]).length, hijack:((window.__GATE_RESULT__||{}).hijack||[]).length, done:((window.__GATE_RESULT__||{}).log||'').includes('ALL GATES DONE')})",
  );
  const s = JSON.parse(state || "{}");
  console.log(`screen=${s.screen} hijack=${s.hijack} done=${s.done}`);
  if (s.done && s.screen >= 12 && s.hijack >= 12) break;
  const mins = (Date.now() - t0) / 60000;
  if (mins > 55) { console.log("TIMEOUT waiting for gates"); break; }
}

// 4. dump results
const result = await evaluate("JSON.stringify(window.__GATE_RESULT__||{})");
writeFileSync(OUT, result ?? "{}");
console.log("WROTE " + OUT + " (" + (result?.length ?? 0) + " bytes)");
ws.close();
process.exit(0);
