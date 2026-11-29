// Diagnose screencast: dump every CDP message for 10s.
const PORT = 9222;
const targets = await (await fetch(`http://localhost:${PORT}/json`)).json();
const t = targets.find((x) => x.type === "page" && x.url.includes("probe.html"));
console.log("target:", t.url);
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let count = 0;
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.method === "Page.screencastFrame") {
    count++;
    console.log("FRAME", count, "session", msg.params.sessionId);
    ws.send(JSON.stringify({ id: 800000 + count, method: "Page.screencastFrameAck", params: { sessionId: msg.params.sessionId } }));
  } else if (msg.method) {
    console.log("EVENT:", msg.method);
  }
};
const rpc = (method, params = {}, mid = 1) => {
  ws.send(JSON.stringify({ id: mid, method, params }));
  return new Promise((res) => {
    const h = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id === mid) { ws.removeEventListener("message", h); res(msg); }
    };
    ws.addEventListener("message", h);
  });
};
await rpc("Page.enable", {}, 1);
const emul = await rpc("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }, 2);
console.log("emulation resp:", JSON.stringify(emul));
const start = await rpc("Page.startScreencast", { format: "jpeg", quality: 80, maxWidth: 1920, maxHeight: 1080, everyFrame: true }, 3);
console.log("screencast start resp:", JSON.stringify(start));
// force a repaint
await rpc("Runtime.evaluate", { expression: "document.title='diag ' + Date.now()" }, 4);
await new Promise((r) => setTimeout(r, 6000));
console.log("frames captured:", count);
ws.close();
process.exit(0);
