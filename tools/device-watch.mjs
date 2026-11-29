// Watch for on-device model readiness, then fire the on-device probe once.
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

function normAvail(raw) {
  if (typeof raw === "string") return raw;
  if (raw && typeof raw === "object") {
    const v = raw.value ?? raw.state ?? raw.availability ?? JSON.stringify(raw);
    return String(v);
  }
  return String(raw);
}

const t0 = Date.now();
for (;;) {
  const avail = normAvail(await evaluate("LanguageModel.availability()"));
  const mins = ((Date.now() - t0) / 60000).toFixed(1);
  console.log(`[${mins}min] availability=${avail}`);
  if (avail === "available") {
    // activate tab + trusted click for user activation
    await send("Page.bringToFront").catch(() => {});
    const box = (await send("Runtime.evaluate", {
      expression:
        "(()=>{const el=document.querySelector('#probe-device');const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()",
      returnByValue: true,
    })).result.result.value;
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1 });
    await new Promise((r) => setTimeout(r, 30000));
    const res = await evaluate("JSON.stringify((window.__PROBE_RESULT__||{}).device)");
    console.log("DEVICE PROBE:", res);
    break;
  }
  if (avail === "unavailable" || mins > 25) { console.log("STOP: not becoming available"); break; }
  await new Promise((r) => setTimeout(r, 20000));
}
ws.close();
process.exit(0);
