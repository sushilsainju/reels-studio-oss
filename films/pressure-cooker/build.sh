#!/bin/sh
# One command: प्रेसर कुकरको सिट्ठी किन बज्छ? (Line-Art Cutaway, 1080x1920, 24 fps)
#   sh build.sh      voice (if missing) → check → timeline → events → picture → mix → master → subtitles → poster
set -e
LIB=$(cd "$(dirname "$0")/../../lemo-opuscar" && pwd)   # absolute: the steps below cd into it
export LIB
HERE=$(cd "$(dirname "$0")" && pwd)
PY="$LIB/.venv/bin/python"
SIZE=1080x1920
cd "$LIB"
"$PY" core/audio/sampler.py --need "$HERE/mix.py"                                  # sample libraries up front
[ -f "$HERE/voice/l9.wav" ] || "$PY" core/tts/tts_zh.py "$HERE/lines.json" "$HERE/voice"                     # ne-NP-SagarNeural, -5%
[ -f "$HERE/voice-samples/l6.wav" ] || "$PY" core/tts/tts_zh.py "$HERE/voice-samples/lines.json" "$HERE/voice-samples"   # Hemkala, for comparison
if [ ! -f "$HERE/voice/asr.log" ]; then
  "$PY" core/tts/asr_check.py "$HERE/lines.json" "$HERE/voice" --lang ne --model small > "$HERE/voice/asr.log" || true
fi
"$PY" "$HERE/voice_check.py" "$HERE/lines.json" "$HERE/voice/asr.log" || echo "voice check: some lines below threshold (warnings, listed above)"
python3 "$HERE/timeline.py" >/dev/null
node core/render/events.mjs "$HERE" --size $SIZE
node core/render/video.mjs "$HERE" --fps 24 --workers "${WORKERS:-3}" --size $SIZE --out "$HERE/out/video.mp4"
"$PY" "$HERE/mix.py"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/pressure-cooker.mp4" 24 0
"$PY" core/render/srt.py "$HERE/cues.json" "$HERE/subtitles_ne.srt"
node core/render/still.mjs "$HERE" 53.9 --size $SIZE --q subs=0 --out "$HERE/out/poster" >/dev/null
cp "$HERE/out/poster/t_53.9.jpg" "$HERE/poster.jpg"
echo "done: $HERE/pressure-cooker.mp4"
