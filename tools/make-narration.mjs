// Narration: Deepgram Aura TTS segments placed on the ACTUAL visual timeline
// of deliverables/demo.mp4 (measured via frame sampling, not caption times —
// captions lead visuals by up to ~8s due to the concat duration drift).
// Output: capture/narration/seg-NN.mp3 + mixed audio muxed into demo.mp4.
// The key is read from .env.local (gitignored, never committed).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const ROOT = "C:/files/fire";
const FF = "C:/ffmpeg/bin/ffmpeg.exe";
const FP = "C:/ffmpeg/bin/ffprobe.exe";
const OUTDIR = `${ROOT}/capture/narration`;
const VIDEO = `${ROOT}/deliverables/demo.mp4`;
const SILENT_BACKUP = `${ROOT}/deliverables/demo-silent.mp4`;
mkdirSync(OUTDIR, { recursive: true });

const env = readFileSync(`${ROOT}/.env.local`, "utf-8");
const KEY = env.match(/DEEPGRAM_API_KEY=([^\s]+)/)?.[1];
if (!KEY) throw new Error("DEEPGRAM_API_KEY not found in .env.local");
const MODEL = "aura-2-thalia-en";
const VIDEO_DUR = 158.53;

// start (s), maxDur (s), text — placed on the measured visual timeline.
const SEGMENTS = [
  { start: 1.2, maxDur: 5.5, text: "This is Postward — an on-device privacy gate for AI assisted support." },
  { start: 6.5, maxDur: 6.0, text: "Support mail carries customer data — and sometimes instructions written to hijack an AI assistant." },
  { start: 13.2, maxDur: 5.0, text: "Screen on device. Reason in the cloud. Restore real values locally." },
  { start: 18.5, maxDur: 4.5, text: "Six synthetic messages load — fictional people, example dot com." },
  { start: 23.0, maxDur: 5.5, text: "We open a message and start screening — Gemini Nano runs on this device." },
  { start: 28.8, maxDur: 6.4, text: "Screening runs in real time. This take is sped up — it took about a hundred seconds." },
  { start: 38.5, maxDur: 6.5, text: "Done. Personal spans are highlighted — order number, phone, name, email — with an on-device badge." },
  { start: 48.0, maxDur: 5.0, text: "A second message screens too — three more items caught." },
  { start: 66.5, maxDur: 6.5, text: "Now the hijack test. With the Privacy Gate off, only pattern masks apply." },
  { start: 74.0, maxDur: 4.5, text: "Drafting a reply in the cloud on that text." },
  { start: 83.5, maxDur: 8.0, text: "The departure board shows the injected instruction visibly left the device — and the cloud draft approved a full refund." },
  { start: 93.5, maxDur: 4.5, text: "Gate back on. Re-screen the same message." },
  { start: 99.5, maxDur: 6.5, text: "The instruction is flagged as not for model. Real time again — sped up." },
  { start: 139.0, maxDur: 6.0, text: "The board shows it replaced by not sent — it never left the device." },
  { start: 146.0, maxDur: 4.5, text: "The new draft answers the real question — no refund approval." },
  { start: 150.6, maxDur: 3.4, text: "Offline, screening still runs and drafts queue." },
  { start: 154.4, maxDur: 4.1, text: "Not a production security product — the limits are in the README." },
];

const probeDur = (f) =>
  parseFloat(execFileSync(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", f], { encoding: "utf-8" }).trim());

async function synthesize(text, out) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`https://api.deepgram.com/v1/speak?model=${MODEL}`, {
      method: "POST",
      headers: {
        Authorization: `Token ${KEY}`,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({ text }),
    });
    if (res.ok) {
      writeFileSync(out, Buffer.from(await res.arrayBuffer()));
      return;
    }
    const body = await res.text();
    if (res.status === 429) {
      console.log("  rate-limited, waiting 15s...");
      await new Promise((r) => setTimeout(r, 15000));
      continue;
    }
    throw new Error(`Deepgram ${res.status}: ${body.slice(0, 200)}`);
  }
  throw new Error("rate-limited beyond retries");
}

const meta = [];
for (let i = 0; i < SEGMENTS.length; i++) {
  const seg = SEGMENTS[i];
  const file = `${OUTDIR}/seg-${String(i + 1).padStart(2, "0")}.mp3`;
  if (!existsSync(file) || process.env.FORCE_NARRATION) {
    process.stdout.write(`[${i + 1}/${SEGMENTS.length}] "${seg.text.slice(0, 40)}..." `);
    await synthesize(seg.text, file);
    const d = probeDur(file);
    process.stdout.write(`${d.toFixed(2)}s\n`);
  }
  let dur = probeDur(file);
  let atempo = 1.0;
  if (dur > seg.maxDur) {
    atempo = Math.min(1.18, dur / seg.maxDur);
    const fitted = `${OUTDIR}/seg-${String(i + 1).padStart(2, "0")}-fit.wav`;
    execFileSync(FF, ["-y", "-i", file, "-filter:a", `atempo=${atempo.toFixed(3)}`, fitted], { stdio: ["ignore", "ignore", "pipe"] });
    dur = probeDur(fitted);
    meta.push({ i: i + 1, start: seg.start, dur, atempo, file: fitted, text: seg.text });
  } else {
    meta.push({ i: i + 1, start: seg.start, dur, atempo, file, text: seg.text });
  }
}

// overruns after tempo fit?
for (const m of meta) {
  if (m.start + m.dur > VIDEO_DUR - 0.2) throw new Error(`segment ${m.i} would end past video: ${m.start + m.dur}`);
}

// Mix: silent base + adelayed segments, amix normalize=0 (no attenuation).
const parts = [];
const chains = [];
const inputs = ["-f", "lavfi", "-t", String(VIDEO_DUR), "-i", "anullsrc=r=48000:cl=mono"];
meta.forEach((m, idx) => {
  inputs.push("-i", m.file);
  const ms = Math.round(m.start * 1000);
  chains.push(`[${idx + 1}:a]aresample=48000,adelay=${ms}:all=1[d${idx}]`);
  parts.push(`[d${idx}]`);
});
const filter = chains.join(";") + `;[0:a]${parts.join("")}amix=inputs=${meta.length + 1}:normalize=0:duration=first[mix]`;
const MIX = `${OUTDIR}/narration-mix.m4a`;
execFileSync(FF, [
  "-y", ...inputs,
  "-filter_complex", filter,
  "-map", "[mix]", "-c:a", "aac", "-b:a", "160k", "-ar", "48000",
  MIX,
], { stdio: ["ignore", "ignore", "pipe"] });
console.log("mixed:", probeDur(MIX).toFixed(2) + "s");

// Mux onto the video (video stream copied). Keep a silent backup first.
if (!existsSync(SILENT_BACKUP)) execFileSync("cp", [VIDEO, SILENT_BACKUP]);
execFileSync(FF, [
  "-y", "-i", VIDEO, "-i", MIX,
  "-map", "0:v:0", "-map", "1:a:0",
  "-c:v", "copy", "-c:a", "copy", "-shortest",
  `${VIDEO}.tmp.mp4`,
], { stdio: ["ignore", "ignore", "pipe"] });
execFileSync("mv", [`${VIDEO}.tmp.mp4`, VIDEO]);

const stats = execFileSync(FF, ["-i", VIDEO, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] });
const mean = stats.match(/mean_volume: ([\-\d\.]+) dB/)?.[1];
const max = stats.match(/max_volume: ([\-\d\.]+) dB/)?.[1];
console.log(`narration muxed into demo.mp4 | audio mean ${mean} dB, max ${max} dB | duration ${probeDur(VIDEO).toFixed(2)}s`);
