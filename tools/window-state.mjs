// Check/fix browser window state (minimized windows drop CDP input).
const PORT = 9222;
const targets = await (await fetch(`http://localhost:${PORT}/json`)).json();
const t = targets.find((x) => x.type === "page" && x.url.includes("probe.html"));
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((res, rej) => {
  id += 1; pending.set(id, res);
  ws.send(JSON.stringify({ id, method, params }));
});
const { windowId } = (await send("Browser.getWindowForTarget")).result;
const bounds = (await send("Browser.getWindowBounds", { windowId })).result.bounds;
console.log("BEFORE:", JSON.stringify(bounds));
if (bounds.windowState && bounds.windowState !== "normal") {
  await send("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  const after = (await send("Browser.getWindowBounds", { windowId })).result.bounds;
  console.log("AFTER:", JSON.stringify(after));
}
ws.close();
process.exit(0);
