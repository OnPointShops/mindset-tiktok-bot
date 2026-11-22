#!/bin/bash
# VXBES Demo auf dem Mac: Doppelklick. Zeigt eine Adresse für dein Handy und eine PIN.
# Die Geräte sind simuliert (LG, Fire TV, Hue, Beamer …). Nichts wird wirklich geschaltet.
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js fehlt. Bitte einmal installieren: https://nodejs.org (LTS-Version), dann nochmal doppelklicken."
  read -r -p "Enter zum Schließen"; exit 1
fi
[ -d node_modules/ws ] || npm install --omit=dev --no-audit --no-fund
node test/mocks/demo-home.js
