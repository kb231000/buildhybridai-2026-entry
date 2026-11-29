// Minimal CDP driver for the dedicated Chrome (port 9222).
// Usage:
//   node cdp.mjs targets
//   node cdp.mjs eval <url-substring> <expression>
//   node cdp.mjs click <url-substring> <selector>   (trusted mouse events)
//   node cdp.mjs open <url>                          (open new tab via CDP)
// Prints JSON results to stdout.

const PORT = process.env.CDP_PORT || 9222;

async function getJson(path, method = "GET") {
  const res = await fetch(`http://localhost:${PORT}${path}`, { method });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  return res.json();
}

async function findTarget(substring) {
  const targets = await getJson("/json");
  const page = targets.filter((t) => t.type === "page");
  if (!substring) return page[0];
  const match = page.find(
    (t) => t.url.includes(substring) || (t.title || "").includes(substring),
  );
  if (!match) {
    throw new Error(
      `No page target matching "${substring}". Have: ${page.map((t) => t.url).join(" | ")}`,
    );
  }
  return match;
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    const events = [];
    ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve: res, reject: rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(JSON.stringify(msg.error)));
        else res(msg.result);
      } else if (msg.method) {
        events.push(msg);
      }
    };
    ws.onopen = () =>
      resolve({
        send: (method, params = {}) =>
          new Promise((res, rej) => {
            id += 1;
            pending.set(id, { resolve: res, reject: rej });
            ws.send(JSON.stringify({ id, method, params }));
          }),
        events,
        close: () => ws.close(),
      });
    ws.onerror = (e) => reject(new Error(`WS error: ${String(e)}`));
  });
}

const [cmd, arg1, arg2] = process.argv.slice(2);

if (cmd === "targets") {
  console.log(JSON.stringify(await getJson("/json"), null, 1));
} else if (cmd === "open") {
  const t = await getJson(`/json/new?${encodeURIComponent(arg1)}`, "PUT");
  console.log(JSON.stringify(t, null, 1));
} else if (cmd === "console") {
  const target = await findTarget(arg1);
  const c = await connect(target.webSocketDebuggerUrl);
  const msgs = [];
  c.events.length = 0;
  c.send("Runtime.enable").catch(() => {});
  c.send("Log.enable").catch(() => {});
  const origPush = c.events.push.bind(c.events);
  c.events = [];
  Object.defineProperty(c, "events", { value: c.events, writable: true });
  // listen via a shim: patch ws handler by re-connecting is complex; poll events
  c.send("Page.enable").catch(() => {});
  await c.send("Page.reload", { ignoreCache: false });
  await new Promise((r) => setTimeout(r, 3500));
  console.log(JSON.stringify(c.events.slice(0, 80), null, 1));
  c.close();
} else if (cmd === "eval") {
  const target = await findTarget(arg1);
  const c = await connect(target.webSocketDebuggerUrl);
  const r = await c.send("Runtime.evaluate", {
    expression: arg2,
    awaitPromise: true,
    returnByValue: true,
  });
  c.close();
  console.log(JSON.stringify(r, null, 1));
} else if (cmd === "click") {
  const target = await findTarget(arg1);
  const c = await connect(target.webSocketDebuggerUrl);
  await c.send("Page.enable").catch(() => {});
  await c.send("Page.bringToFront").catch(() => {});
  const vis = await c.send("Runtime.evaluate", {
    expression: "document.visibilityState",
    returnByValue: true,
  });
  if (vis.result.value !== "visible") {
    c.close();
    throw new Error(
      `REFUSED: renderer not visible (${vis.result.value}) — foreground the window first`,
    );
  }
  const box = await c.send("Runtime.evaluate", {
    expression: `(() => { const el = document.querySelector(${JSON.stringify(arg2)}); if (!el) return null; const r = el.getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2}; })()`,
    returnByValue: true,
  });
  const p = box.result.value;
  if (!p) {
    c.close();
    throw new Error(`Selector not found: ${arg2}`);
  }
  for (const type of ["mousePressed", "mouseReleased"]) {
    await c.send("Input.dispatchMouseEvent", {
      type,
      x: p.x,
      y: p.y,
      button: "left",
      clickCount: 1,
    });
  }
  c.close();
  console.log(JSON.stringify({ clicked: arg2, at: p }));
} else {
  console.error("Unknown command. Use: targets | eval | click | open");
  process.exit(1);
}
