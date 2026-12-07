# Impeccable in diesem Repo

Design-Skill von Paul Bakaus (Apache 2.0), Version 4.13.1, Stand Commit 900b47e vom 06.12.2026,
Quelle https://github.com/pbakaus/impeccable. Lizenz und Drittanbieter-Hinweise liegen daneben.

Übernommen sind nur die Textteile: SKILL.md und reference/. Bewusst weggelassen:

- scripts/: Startprogramm, das beim ersten Lauf eine Programmdatei aus dem Netz lädt, dazu ein
  Browser-Werkzeug mit über 500 KB Code. Das ist fremder Code, der auf Kais Rechner mit seinen Dateien
  laufen würde (Regel in CLAUDE.md).
- Hooks: würden nach jeder Dateiänderung dieses Programm starten, auch beim Autopilot.
- Eigene Agenten des Pakets und das Konto-Login.

Ohne Startprogramm arbeitet der Skill nach seiner eigenen Regel "Launcher unavailable": Er liest
vorhandene PRODUCT.md und DESIGN.md direkt und befolgt die Anleitungen in reference/. Befehle wie
"impeccable shot", "detect", "live" oder "hooks" stehen damit nicht zur Verfügung; Screenshots macht
Claude mit dem vorinstallierten Playwright.

Aufruf: /impeccable mit einem Befehl, z. B. "/impeccable critique projekte/werbeplattform/app/index.html".
