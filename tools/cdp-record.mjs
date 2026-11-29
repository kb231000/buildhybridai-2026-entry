// CDP screencast recorder: captures a tab as JPEG frames, then assembles an MP4.
// Usage: node cdp-record.mjs <url-substring> <seconds> <outPrefix> [ack=true]
// Output: capture/<prefix>/frame-NNNN.jpg + timestamps.json, then <prefix>.mp4 via ffmpeg.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const PORT = 9222;
const [sub, secondsArg, prefix, ackArg] = process.argv.slice(2);
if (!sub || !secondsArg || !prefix) {
  console.error("usage: node cdp-record.mjs <url-substring> <seconds> <outPrefix>");
  process.exit(1);
}
const SECONDS = Number(secondsArg);
const DIR = new URL("../capture/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const OUT = `${DIR}${prefix}`;
mkdirSync(OUT, { recursive: true });

const targets = await (await fetch(`http://localhost:${PORT}/json`)).json();
const t = targets.find((x) => x.type === "page" && x.url.includes(sub));
if (!t) throw new Error("target not found: " + sub);

const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else if (msg.method === "Page.screencastFrame") {
    const { data, metadata, sessionId } = msg.params;
    const seq = frames.length;
    const file = `${OUT}/frame-${String(seq).padStart(5, "0")}.jpg`;
    writeFileSync(file, Buffer.from(data, "base64"));
    frames.push({ file, ts: metadata.timestamp, seq });
    if (ackArg !== "noack") {
      ws.send(JSON.stringify({ id: 900000 + seq, method: "Page.screencastFrameAck", params: { sessionId } }));
    }
  }
};
const send = (method, params = {}) => new Promise((res) => {
  id += 1; pending.set(id, res);
  ws.send(JSON.stringify({ id, method, params }));
});

const frames = [];
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
});
await send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 1920, maxHeight: 1080, everyFrame: true });
// Drive repaints: screencast only emits on paint, and a static page may not paint.
const repaint = setInterval(() => {
  send("Runtime.evaluate", {
    expression: `document.body.style.transform='translateY(${Math.random() * 0.4}px)'`,
  }).catch(() => {});
}, 100);
const t0 = Date.now();
await new Promise((r) => setTimeout(r, SECONDS * 1000));
clearInterval(repaint);
await send("Page.stopScreencast");
ws.close();

writeFileSync(`${OUT}/timestamps.json`, JSON.stringify({ startedAt: t0, frames }, null, 1));
console.log(`captured ${frames.length} frames in ${SECONDS}s -> ${OUT}`);

// Assemble with ffmpeg using frame timestamps (variable frame rate).
if (frames.length > 1) {
  const concat = frames.map((f, i) => i === 0
    ? `file '${f.file.replace(/\\/g, "/")}'\nduration ${(frames[1].ts - frames[0].ts).toFixed(3)}`
    : `file '${f.file.replace(/\\/g, "/")}'\nduration ${(i < frames.length - 1 ? frames[i + 1].ts - f.ts : 0.04).toFixed(3)}`
  ).join("\n") + `\nfile '${frames[frames.length - 1].file.replace(/\\/g, "/")}'`;
  writeFileSync(`${OUT}/concat.txt`, concat);
  try {
    execFileSync("C:/ffmpeg/bin/ffmpeg.exe", [
      "-y", "-f", "concat", "-safe", "0", "-i", `${OUT}/concat.txt`,
      "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "medium",
      "-movflags", "+faststart", `${DIR}${prefix}.mp4`,
    ], { stdio: ["ignore", "ignore", "pipe"] });
    console.log(`wrote ${DIR}${prefix}.mp4`);
  } catch (e) {
    console.error("ffmpeg failed:", String(e.stderr || e).slice(-600));
  }
}
process.exit(0);
