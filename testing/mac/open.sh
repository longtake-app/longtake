#!/bin/bash
# Opens the built app on a Mac as a person would, in a data folder of its own and without sound, and
# proves that it plays. Another copy can be named: `open.sh /Applications/Longtake.app`. Pictures of
# the screen and the app lie in testing/work/mac afterwards.
set -euo pipefail
cd "$(dirname "$0")/../.."
place="$PWD/testing/work/mac"
app="${1:-$PWD/src-tauri/target/debug/bundle/macos/Longtake.app}"
film="$place/film.mp4"
sockets="${TMPDIR:-/tmp}"
waits_seconds=30
mkdir -p "$place/data"
export LONGTAKE_DATA_FOLDER="$place/data"

fail() {
  echo "FAILED: $1"
  cat "$place"/*.log | tail -n 40
  exit 1
}

# The socket over which Longtake speaks to its mpv. Each start has one of its own.
find_socket() {
  local found
  for _ in $(seq $((waits_seconds * 4))); do
    found=$(find "$sockets" -maxdepth 1 -name 'longtake-*' -type s -newer "$place/began" | head -n 1)
    if [ -n "$found" ]; then
      echo "$found"
      return
    fi
    sleep 0.25
  done
}

# What mpv says about one of its properties.
ask() {
  printf '{"command":["get_property","%s"]}\n' "$1" | nc -U -w 1 "$socket" |
    node -e "
      const lines = require('fs').readFileSync(0, 'utf8').split('\n').filter(Boolean)
      console.log(lines.map((line) => JSON.parse(line)).find((each) => 'error' in each)?.data)"
}

ffmpeg -loglevel error -y -f lavfi -i testsrc2=size=1280x720:rate=30:duration=60 \
  -c:v libx264 -preset ultrafast -pix_fmt yuv420p "$film"

echo "== the home page"
"$app/Contents/MacOS/longtake" > "$place/home.log" 2>&1 &
program=$!
sleep 12
screencapture -x "$place/home.png"
kill -0 "$program" || fail "the app has ended by itself"
kill "$program"
wait "$program" || true

echo "== a film from the command line"
touch "$place/began"
sleep 1
"$app/Contents/MacOS/longtake" --ao=null "--log-file=$place/mpv.txt" "$film" \
  > "$place/playing.log" 2>&1 &
program=$!
socket=$(find_socket)
[ -n "$socket" ] || fail "mpv does not listen"
sleep 1
screencapture -x "$place/playing.png"
first=$(ask time-pos)
sleep 4
screencapture -x "$place/playing-later.png"
second=$(ask time-pos)
echo "drawn with $(ask current-vo), at $first and then $second seconds"
echo "pictures a second: $(ask estimated-vf-fps), dropped: $(ask frame-drop-count)"
[ "$(ask current-vo)" = libmpv ] || fail "the picture is not in the window"
# A Mac of GitHub has no graphics card, so the film goes on slower there than it should.
node -e "process.exit($second > $first + 0.5 ? 0 : 1)" || fail "the film stands still"
kill -0 "$program" || fail "the app has ended by itself"

echo "== a crash leaves no mpv behind"
kill -9 "$program"
sleep 2
if pgrep -x mpv; then fail "mpv outlived Longtake"; fi

echo "== a film from the Finder"
touch "$place/began"
sleep 1
open --env "LONGTAKE_DATA_FOLDER=$place/data" -a "$app" "$film"
socket=$(find_socket)
[ -n "$socket" ] || fail "the Finder opened no film"
sleep 3
echo "it plays $(ask path)"
screencapture -x "$place/finder.png"

echo "== quitting from the Dock"
osascript -e 'tell application "Longtake" to quit' || echo "nobody may ask it to quit here"
sleep 3
if pgrep -x longtake; then echo "it is still there"; fi
pkill -x longtake || true
ditto -c -k --keepParent "$app" "$place/Longtake.app.zip"
echo "passed"
