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
    (1.0, 16.0), (17.0, 28.5), (28.5, 36.0), (88.0, 98.0), (97.5, 106.0),
    (137.0, 145.0), (145.0, 153.0), (152.5, 161.0), (160.5, 165.0),
    (164.5, 172.0), (229.0, 237.0), (237.0, 243.0), (242.5, 252.0),
    (252.0, 264.0), (264.5, 273.0), (274.0, 281.0), (282.0, 291.5),
]

def rel(f):
    return f["ts"] - base

selected = []
for a, b in RANGES:
    for f in frames:
        r = rel(f)
        if a <= r < b:
            selected.append(f)
# ensure strictly increasing, dedupe by seq
seen = set()
sel = []
for f in selected:
    if f["seq"] in seen:
        continue
    seen.add(f["seq"])
    sel.append(f)
print(f"selected {len(sel)} of {len(frames)} frames")

# concat with real deltas (capped at 1.2s so no freeze exceeds ~1.2s)
lines = []
for i, f in enumerate(sel):
    path = f"C:/files/fire/capture/demo/frame-{f['seq']:05d}.jpg"
    if i + 1 < len(sel):
        d = min(sel[i + 1]["ts"] - f["ts"], 1.2)
    else:
        d = 0.8
    d = max(d, 0.04)
    lines.append(f"file '{path}'\nduration {d:.3f}")
lines.append(f"file 'C:/files/fire/capture/demo/frame-{sel[-1]['seq']:05d}.jpg'")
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
