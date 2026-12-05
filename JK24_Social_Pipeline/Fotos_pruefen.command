#!/bin/bash
# Doppelklick: Kontaktbogen oeffnen und neue Fotos einmalig als in Ordnung markieren.
cd "$(dirname "$0")"
python3 jk24_social.py fotos
read -p "Fertig. Enter zum Schliessen."
