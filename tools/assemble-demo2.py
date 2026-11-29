"""Assemble the final demo from frame timestamps: select frames in chosen
capture-relative ranges, write one concat with true per-frame deltas (capped),
encode once. No fake content — only the wait-time is dropped."""
import json
import subprocess

FF = "C:/ffmpeg/bin/ffmpeg.exe"
TS = "C:/files/fire/capture/demo/timestamps.json"
OUT = "C:/files/fire/capture/demo-cut2.mp4"

data = json.load(open(TS, encoding="utf-8"))
frames = data["frames"]
t0 = data["startedAt"] / 1000.0  # ms -> s; frame ts are CDP seconds relative-ish
base = frames[0]["ts"]

RANGES = [
    (1, 16), (16, 30), (30, 40), (114, 127), (128, 138), (180, 190),
    (190.4, 199), (199, 207), (207, 212), (212, 222), (312, 322),
    (320.5, 326), (326, 333.5), (333.5, 343), (345, 352), (356, 361),
    (364, 372),
]

def rel(f):
    return f["ts"] - base

selected = []
last_before = None
for a, b in RANGES:
    in_range = [f for f in frames if a <= rel(f) < b]
    if in_range:
        for f in in_range:
            selected.append(("frame", f))
    else:
        # static hold: screencast emits nothing while nothing changes —
        # hold the nearest earlier frame for the range duration.
        prior = [f for f in frames if rel(f) < a]
        if prior:
            selected.append(("hold", (prior[-1], min(b - a, 12.0))))
        else:
            print(f"WARN: no frames at all for range {a}-{b}")
# dedupe by seq for frame entries
seen = set()
sel = []
for kind, item in selected:
    seq = item["seq"] if kind == "frame" else item[0]["seq"]
    key = (kind, seq)
    if key in seen:
        continue
    seen.add(key)
    sel.append((kind, item))
print(f"selected {len(sel)} entries")

# concat: real deltas for consecutive frames (capped at 1.2s), explicit holds
lines = []
i = 0
while i < len(sel):
    kind, item = sel[i]
    if kind == "hold":
        f, dur = item
        path = f"C:/files/fire/capture/demo/frame-{f['seq']:05d}.jpg"
        lines.append(f"file '{path}'\nduration {dur:.3f}")
        i += 1
        continue
    f = item
    nxt = sel[i + 1] if i + 1 < len(sel) else None
    if nxt and nxt[0] == "frame":
        d = min(nxt[1]["ts"] - f["ts"], 1.2)
    elif nxt and nxt[0] == "hold":
        d = min(nxt[1][0]["ts"] - f["ts"], 1.2)
    else:
        d = 1.0
    d = max(d, 0.04)
    path = f"C:/files/fire/capture/demo/frame-{f['seq']:05d}.jpg"
    lines.append(f"file '{path}'\nduration {d:.3f}")
    i += 1
last = sel[-1][1]
last_frame = last if sel[-1][0] == "frame" else last[0]
lines.append(f"file 'C:/files/fire/capture/demo/frame-{last_frame['seq']:05d}.jpg'")
open("C:/files/fire/capture/demo/concat-cut.txt", "w").write("\n".join(lines))

subprocess.run([
    FF, "-y", "-f", "concat", "-safe", "0", "-i", "C:/files/fire/capture/demo/concat-cut.txt",
    "-vf", "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=30,format=yuv420p",
    "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-movflags", "+faststart",
    OUT,
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

probe = subprocess.run(["C:/ffmpeg/bin/ffprobe.exe", "-v", "error", "-show_entries",
                        "format=duration,size", "-of", "default=nw=1", OUT],
                       capture_output=True, text=True)
print(probe.stdout)
