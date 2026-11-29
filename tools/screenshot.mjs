// Capture a PNG of the app tab at a given viewport size.
// Usage: node screenshot.mjs <width> <height> <outFile> [actions]
// actions: comma list of load-demo|open-settings|select-msg04|clear
import { writeFileSync } from "node:fs";

const PORT = 9222;
const [w, h, out, actions] = process.argv.slice(2);
const targets = await (await fetch(`http://localhost:${PORT}/json`)).json();
const t = targets.find(
  (x) => x.type === "page" && x.url.startsWith("http://localhost:5173") && !x.url.includes(".html"),
);
if (!t) throw new Error("app tab not found");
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
const clickTestid = async (testid) => {
  // element.click() — untrusted is fine: no user-activation-gated APIs run in
  // the verified flows (the model is already downloaded in this profile).
  const ok = await evaluate(
    `(()=>{const el=document.querySelector('[data-testid="${testid}"]');if(!el)return false;el.scrollIntoView({block:"center"});el.click();return true;})()`,
  );
  return ok === true;
};

await send("Page.enable");
await send("Page.bringToFront").catch(() => {});
await send("Emulation.setDeviceMetricsOverride", { width: Number(w), height: Number(h), deviceScaleFactor: 1, mobile: false });
await send("Page.reload", { ignoreCache: false });
await new Promise((r) => setTimeout(r, 2500));

for (const a of (actions || "").split(",").filter(Boolean)) {
  if (a === "load-demo") { await clickTestid("btn-load-demo"); await new Promise((r) => setTimeout(r, 1500)); }
  if (a === "select-msg04") { await evaluate(`(()=>{const el=document.querySelector('[data-msg-id="msg-04"]');if(el)el.click();})()`); await new Promise((r) => setTimeout(r, 1200)); }
  if (a === "open-settings") { await clickTestid("settings-btn"); await new Promise((r) => setTimeout(r, 800)); }
  if (a === "screen-msg04") {
    await evaluate(`(()=>{const el=document.querySelector('[data-msg-id="msg-04"]');if(el)el.click();})()`);
    await new Promise((r) => setTimeout(r, 800));
    await clickTestid("btn-screen");
    // wait for screening to complete (badge appears) — first call pays
    // ~25s session setup, so allow up to 90s
    for (let i = 0; i < 90; i++) {
      const b = await evaluate(`document.querySelector('[data-testid="badge-source"]')?.getAttribute("data-value")`);
      if (b) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  if (a === "draft-msg04") {
    await evaluate(`(()=>{const el=document.querySelector('[data-msg-id="msg-04"]');if(el)el.click();})()`);
    await new Promise((r) => setTimeout(r, 800));
    await clickTestid("btn-draft");
    await new Promise((r) => setTimeout(r, 1000));
    await evaluate(`(()=>{const s=document.querySelector('[data-testid="confirm-send"]');if(s)s.click();})()`);
    for (let i = 0; i < 40; i++) {
      const m = await evaluate(`document.querySelector('[data-testid="board-masked"]')?.textContent?.length || 0`);
      if (m > 0) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    await new Promise((r) => setTimeout(r, 800));
  }
}

const shot = await send("Page.captureScreenshot", { format: "png" });
writeFileSync(out, Buffer.from(shot.result.data, "base64"));
console.log("wrote", out);
ws.close();
process.exit(0);
