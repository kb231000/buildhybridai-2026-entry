#!/bin/bash
# Assemble the final demo video: trim dead waits out of the 277.5s raw capture.
# Segments are capture-relative second ranges chosen to keep every real result
# visible while cutting the long on-device waits (captioned as "sped up").
set -e
FF="C:/ffmpeg/bin/ffmpeg.exe"
RAW="C:/files/fire/capture/demo-raw.mp4"
OUT="C:/files/fire/deliverables/demo.mp4"
TMP="C:/files/fire/capture/demo/seg"
mkdir -p "$TMP"

# capture-relative ranges: start end
SEGMENTS=(
  "2.0 14.0"     # S1 empty state + load demo six
  "17.0 27.0"    # S2 select msg-01 + Screen message click
  "28.5 33.0"    # S3 screening starts (elapsed counter)
  "91.0 97.5"    # S4 screening completes: highlights + on_device badge
  "97.5 104.0"   # S5 msg-02 select + screen
  "138.5 145.0"  # S6 msg-02 completes
  "145.0 152.5"  # S7 gate off + draft reply + confirm
  "152.5 160.0"  # S8 gate-off board hold: instruction visibly sent
  "161.0 164.5"  # S9 gate on toggle
  "164.5 169.0"  # S10 re-screen starts
  "231.0 237.0"  # S11 gate-on screening completes
  "237.0 242.5"  # S12 draft + redaction visible
  "242.5 249.0"  # S13 hold on redacted board
  "252.0 262.5"  # S14 departure board close (beat 4)
  "263.5 272.0"  # S15 offline + queued
  "274.5 280.5"  # S16 back online + ready
  "283.0 291.0"  # S17 closing hold
)

i=0
for seg in "${SEGMENTS[@]}"; do
  set -- $seg
  i=$((i+1))
  n=$(printf "%02d" $i)
  "$FF" -y -ss "$1" -to "$2" -i "$RAW" \
    -vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,format=yuv420p" \
    -an -c:v libx264 -preset fast -crf 20 "$TMP/seg-$n.mp4" 2>/dev/null
done

# concat list
LIST="$TMP/list.txt"
> "$LIST"
for f in "$TMP"/seg-*.mp4; do echo "file '$f'" >> "$LIST"; done

"$FF" -y -f concat -safe 0 -i "$LIST" -c:v libx264 -preset medium -crf 20 \
  -movflags "+faststart" -r 30 \
  "C:/files/fire/capture/demo-cut.mp4" 2>/dev/null

"C:/ffmpeg/bin/ffprobe.exe" -v error -show_entries format=duration,size -of default=nw=1 "C:/files/fire/capture/demo-cut.mp4"
echo "DONE: demo-cut.mp4"
