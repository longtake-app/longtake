#!/bin/bash
# Opens the built app with a made film, in a data folder of its own and without sound, and proves
# that the app and mpv run. Pictures of the screen and the app lie in testing/work/mac afterwards.
set -euo pipefail
cd "$(dirname "$0")/../.."
place="$PWD/testing/work/mac"
app="src-tauri/target/debug/bundle/macos/Longtake.app"
waits_seconds=12
mkdir -p "$place/data"

ffmpeg -loglevel error -y -f lavfi -i testsrc2=size=1280x720:rate=30:duration=60 \
  -c:v libx264 -preset ultrafast -pix_fmt yuv420p "$place/film.mp4"
export LONGTAKE_DATA_FOLDER="$place/data"

"$app/Contents/MacOS/longtake" > "$place/home.log" 2>&1 &
program=$!
sleep "$waits_seconds"
screencapture -x "$place/home.png"
kill "$program"
wait "$program" || true

# mpv by itself first, with what Longtake always gives it: whatever it refuses is said here.
mpv --version | head -n 1
always=$(node -p "require('./config/engine.json').arguments.join(' ')")
# shellcheck disable=SC2086
mpv --no-config $always --idle=no --terminal=yes --vo=null --ao=null --frames=1 "$place/film.mp4"

"$app/Contents/MacOS/longtake" --ao=null "--log-file=$place/mpv.log" "$place/film.mp4" \
  > "$place/playing.log" 2>&1 &
program=$!
for second in $(seq "$waits_seconds"); do
  sleep 1
  echo "after $second s: $(pgrep -P "$program" -l | tr '\n' ' ')"
done | tee "$place/programs.txt"
screencapture -x "$place/playing.png"
cat "$place/home.log" "$place/playing.log"
tail -n 60 "$place/mpv.log" || true
ls "${TMPDIR:-/tmp}" | grep longtake || true
kill -0 "$program"
pgrep -P "$program" mpv
kill "$program"
ditto -c -k --keepParent "$app" "$place/Longtake.app.zip"
