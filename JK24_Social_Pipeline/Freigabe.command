#!/bin/bash
# Doppelklick: wartende Videos ansehen, freigeben (Caption landet in der Zwischenablage) oder verwerfen.
cd "$(dirname "$0")"
python3 jk24_social.py freigabe
read -p "Fertig. Enter zum Schliessen."
