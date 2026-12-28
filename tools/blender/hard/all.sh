#!/bin/bash
# Rebuild models in parallel: tools/blender/hard/all.sh [script names without .py]
cd "$(dirname "$0")" || exit 1
for f in ${@:-rides_boards rides_silly boat_skiff boat_bowrider boat_eighties boat_wakeboat boat_offshore boat_hydroplane boat_duckboat}; do
  blender --background --factory-startup --python "$f.py" 2>&1 | grep -E "EXPORT|per level|Error|line |error" &
done; wait
