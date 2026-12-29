#!/bin/bash
# Double-click to play Tow Masters on this Mac, without the web link.
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is missing. Install it from https://nodejs.org, then double-click this again."
  read -r -p "Press Enter to close."
  exit 1
fi
if [ ! -d node_modules ] || [ package-lock.json -nt node_modules ]; then echo "First start: getting the pieces ready..."; npm ci --ignore-scripts || exit 1; touch node_modules; fi
# The game is built again whenever the folder holds a newer version than the last build.
now=$(git rev-parse HEAD 2>/dev/null || echo none)
built=$(cat .last-build 2>/dev/null || echo never)
if [ ! -f dist/index.html ] || [ "$now" != "$built" ]; then
  echo "Building the game, about a minute..."
  npm run build || exit 1
  echo "$now" > .last-build
fi
echo "Tow Masters is starting. Keep this window open while you play. Close it to stop."
if curl -s -m 2 http://localhost:4173/ | grep -q "Tow Masters"; then echo "It is already running."; open http://localhost:4173/; exit 0; fi
# Always the same address: the browser keeps your progress by address.
npx vite preview --port 4173 --strictPort --bypass-lock --open || read -r -p "Port 4173 is used by another program. Close that one and try again. Press Enter."
