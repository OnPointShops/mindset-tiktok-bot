# Taste-Skill: was installiert ist und warum

Quelle: github.com/leonxlnx/taste-skill, Version 2.5.1, Commit 952435f, MIT-Lizenz (LICENSE).
Installiert am 07.12.2026 auf Kais Wunsch.

**Übernommen:** SKILL.md (Regeln und Arbeitsweise) und `references/` (440 KB Text).

**Weggelassen:**
- der Stop-Hook im Frontmatter. Er startet bei jedem Sitzungsende `node gate.mjs`, auch in Sitzungen ohne Webseite.
- `scripts/` (gate, start, copy-lint, shoot, perf und weitere, 1,6 MB Node-Code)
- `assets/` (38 MB Komponenten, Effekte, Shader, Fotos)

Der Grund ist dieselbe Regel wie bei impeccable: fremder ausführbarer Code läuft nicht ungeprüft mit Kais Daten. Für die Vollversion müsste jemand die Skripte einzeln lesen, dann `scripts/` und `assets/` nach `.claude/skills/taste/` kopieren und den Hook bewusst freigeben.

**Für Flächenwerk:** Die Marke ist gesetzt (Plakat, Orange, Archivo). Taste liefert Text-, Layout- und Copy-Regeln. Effekte, Shader und Stockfotos aus dem Skill passen nicht zu dieser Seite.
