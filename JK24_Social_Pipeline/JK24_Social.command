#!/bin/bash
# Doppelklick: ein neues Video nach Wochenplan bauen und den Ueberblick zeigen.
cd "$(dirname "$0")"
python3 jk24_social.py neu
python3 jk24_social.py status
read -p "Fertig. Enter zum Schliessen."
