#!/bin/bash
# VXBES Hub starten (Mac): Doppelklick. Fenster offen lassen, solange du steuern willst.
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js fehlt. Bitte einmal installieren: https://nodejs.org (LTS-Version), dann nochmal doppelklicken."
  read -r -p "Enter zum Schließen"; exit 1
fi
[ -d node_modules/ws ] || npm install --omit=dev --no-audit --no-fund
node hub/server.js
