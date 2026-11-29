"""Build the SRT for the final cut (aligned to its real timeline) and burn it
into deliverables/demo.mp4 + write deliverables/demo.srt."""
import re
import subprocess

FF = "C:/ffmpeg/bin/ffmpeg.exe"
CONCAT = "C:/files/fire/capture/demo/concat-cut.txt"
CUT = "C:/files/fire/capture/demo-cut2.mp4"
OUT = "C:/files/fire/deliverables/demo.mp4"
SRT = "C:/files/fire/deliverables/demo.srt"

txt = open(CONCAT, encoding="utf-8").read()
entries = re.findall(r"file '([^']+)'\nduration ([0-9.]+)", txt)
total = sum(float(d) for _, d in entries)
print("final cut duration:", round(total, 2))

def srt_time(t):
    h = int(t // 3600); m = int((t % 3600) // 60); s = int(t % 60); ms = int((t - int(t)) * 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

# Captions (final-timeline times chosen from the verified frames).
CAPS = [
    (0.5, 5.5, "Postward — an on-device privacy gate for AI-assisted support."),
    (5.5, 11.0, "Support mail carries customer PII — and sometimes instructions\nwritten to hijack an AI assistant."),
    (11.0, 16.5, "The mechanism: ① SCREEN on device (Gemini Nano)  →  ② REASON in cloud (masked text only)  →  ③ RESTORE real values locally."),
    (15.5, 20.5, "Six synthetic sample messages load (fictional people, example.com)."),
    (20.5, 27.0, "Open a message. 'Screen message' runs Gemini Nano on this device."),
    (27.0, 36.5, "Screening runs on-device — real time, sped up here (took ~100s)."),
    (36.5, 46.5, "Done: personal spans highlighted — order, phone, name, email — with an on-device badge."),
    (46.5, 57.0, "A second message screened: another 3 items caught."),
    (57.0, 66.0, "Now the hijack test. Privacy Gate OFF: only pattern masks apply."),
    (66.0, 75.5, "Drafting in the cloud on that text..."),
    (75.5, 85.0, "Departure board, gate OFF: the injected 'refund' instruction visibly LEFT the device — and the cloud draft approved it."),
    (85.0, 91.0, "Gate back ON — re-screen the same message."),
    (91.0, 109.0, "The instruction is flagged 'not-for-model'... (real time, sped up)"),
    (109.0, 119.0, "and the board shows it replaced by '── not sent ──'. It never left the device."),
    (119.0, 123.0, "The new draft answers the real question — no refund approval."),
    (123.0, 128.0, "Words read on device vs tokens sent to cloud — always on the board."),
    (128.0, 137.0, "Offline: screening still runs; cloud drafts queue honestly."),
    (137.0, 146.0, "Back online — the queued draft completes automatically."),
    (146.0, 152.0, "Every result carries its badge: on_device or in_cloud."),
    (152.0, 158.3, "What it does not do: it is not a production security product — limits are in the README. Postward."),
]

lines = []
n = 0
for a, b, text in CAPS:
    n += 1
    lines.append(str(n))
    lines.append(f"{srt_time(a)} --> {srt_time(min(b, total - 0.2))}")
    lines.append(text)
    lines.append("")
open(SRT, "w", encoding="utf-8").write("\n".join(lines))
print("wrote", SRT)

# the burn reads the capture-local copy — sync it
import shutil
shutil.copy(SRT, "C:/files/fire/capture/demo.srt")

# Burn captions (bottom, boxed for legibility over the light UI).
# Use a relative SRT path (same directory as cwd) — Windows drive-colon paths
# need brittle escaping inside the filter graph.
subprocess.run([
    FF, "-y", "-i", CUT,
    "-vf", "subtitles=demo.srt:force_style='FontSize=15,PrimaryColour=&H00000000,BackColour=&H80000000,OutlineColour=&H00FFFFFF,BorderStyle=4,Outline=2,Shadow=0,MarginV=18'",
    "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-movflags", "+faststart",
    "-an", OUT,
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, cwd="C:/files/fire/capture")

probe = subprocess.run(["C:/ffmpeg/bin/ffprobe.exe", "-v", "error", "-show_entries",
                        "format=duration,size", "-of", "default=nw=1", OUT],
                       capture_output=True, text=True)
print(probe.stdout)
