#!/bin/bash
# Richtet den taeglichen Lauf auf dem Mac ein (launchd, 06:40 Uhr).
# Verschlaeft der Mac den Termin, holt launchd ihn beim Aufwachen nach.
# Rueckgaengig: launchctl unload ~/Library/LaunchAgents/de.jk24.social.plist && rm die Datei
set -e
HIER="$(cd "$(dirname "$0")" && pwd)"
PY="$(command -v python3)"
python3 -m pip install --user -q -r "$HIER/requirements.txt" || echo "Hinweis: OpenCV nicht installiert, Unschaerfe nur manuell."
mkdir -p "$HIER/daten" ~/Library/LaunchAgents
PLIST=~/Library/LaunchAgents/de.jk24.social.plist
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>de.jk24.social</string>
  <key>ProgramArguments</key><array><string>$PY</string><string>$HIER/jk24_social.py</string><string>taeglich</string></array>
  <key>WorkingDirectory</key><string>$HIER</string>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin</string></dict>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>6</integer><key>Minute</key><integer>40</integer></dict>
  <key>StandardOutPath</key><string>$HIER/daten/launchd.log</string>
  <key>StandardErrorPath</key><string>$HIER/daten/launchd.log</string>
</dict></plist>
PL
launchctl unload "$PLIST" 2>/dev/null || true
launchctl load "$PLIST"
chmod +x "$HIER"/*.command
echo "Eingerichtet: jeden Morgen 06:40 ein neues Video in zur_freigabe/."
