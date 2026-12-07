#!/bin/bash
# Capture real arduino-cli output as parser fixtures.
#
# Run inside the compile image with this folder mounted at /out:
#   docker run --rm -v "$PWD:/out" -w /out --entrypoint bash \
#     workbench-compile:0.2.0 test/fixtures/capture.sh
#
# Every .txt here is verbatim compiler output; no fixture is hand-written.
set -u
export ARDUINO_BUILD_CACHE_PATH=/var/cache/arduino
OUT="${1:-/out}"

capture() {
  local name="$1"
  local work="/tmp/cap/$name"
  rm -rf "$work"
  mkdir -p "$work/sketch"
  cp "$OUT/$name.ino" "$work/sketch/sketch.ino"
  arduino-cli compile --fqbn arduino:avr:uno --output-dir "$work/out" \
    --warnings all --no-color "$work/sketch" > "$OUT/$name.txt" 2>&1
  local code=$?
  echo "$name -> exit $code, $(wc -l < "$OUT/$name.txt") lines"
}

for sketch in "$OUT"/*.ino; do
  name="$(basename "$sketch" .ino)"
  capture "$name"
done
