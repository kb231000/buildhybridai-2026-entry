// One-off: reload probe page and dump console + exception messages.
const PORT = 9222;
const SUB = process.argv[2] || "probe.html";
const targets = await (await fetch(`http://localhost:${PORT}/json`)).json();
const t = targets.find((x) => x.type === "page" && x.url.includes(SUB));
if (!t) throw new Error("target not found: " + SUB);
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 100;
const pending = new Map();
const msgs = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else if (msg.method === "Runtime.exceptionThrown") {
    msgs.push("EXCEPTION: " + JSON.stringify(msg.params.exceptionDetails).slice(0, 1200));
  } else if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(msg.params.type)) {
    msgs.push("CONSOLE." + msg.params.type + ": " + JSON.stringify(msg.params.args).slice(0, 800));
  } else if (msg.method === "Log.entryAdded") {
    msgs.push("LOG." + msg.params.entry.level + ": " + msg.params.entry.text.slice(0, 500));
  }
};
const send = (method, params = {}) => new Promise((res) => {
  id += 1; pending.set(id, res);
  ws.send(JSON.stringify({ id, method, params }));
});
await send("Runtime.enable");
await send("Log.enable");
await send("Page.enable");
await send("Page.reload", { ignoreCache: false });
await new Promise((r) => setTimeout(r, 4000));
console.log(msgs.join("\n") || "(no console/log/exception output)");
ws.close();
process.exit(0);
