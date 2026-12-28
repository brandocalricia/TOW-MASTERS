#!/bin/bash
# Double-click to play Tow Masters on this Mac, without the web link.
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is missing. Install it from https://nodejs.org, then double-click this again."
  read -r -p "Press Enter to close."
  exit 1
fi
if [ ! -d node_modules ]; then echo "First start: getting the pieces ready..."; npm ci --ignore-scripts || exit 1; fi
if [ ! -f dist/index.html ]; then echo "Building the game..."; npm run build || exit 1; fi
echo "Tow Masters is starting. Keep this window open while you play. Close it to stop."
npx vite preview --port 4173 --open
