# JK24 Wochenplan: 3 Reels pro Woche, 4 Wochen

Stand: 05.12.2026. Kanal: Instagram Reels. TikTok und YouTube Shorts erst nach der
Prüfung durch `recht` und frühestens ab Woche 5 (siehe `MARKT_UND_TRENDS.md`, Abschnitt 1).

**Die Erfolgszahl ist: Anfragen von Standortpartnern.** Gemeint sind Betriebe oder Vermieter,
die sich per DM, Mail oder Anruf melden und eine Fläche anbieten. Aufrufe und Follower sind
nur Hinweise darauf, ob die Videos überhaupt gesehen werden.

## Bevor es losgeht (einmalig)

1. `recht` prüft Hook-Bank, Kontoname und Bio. Ohne dieses Ja wird nichts veröffentlicht.
2. Bio-Vorschlag (vor der Prüfung nicht verwenden): "Automatenbetrieb aus Trier. Wir suchen
   Flächen in Trier und Umgebung. Standort anbieten: DM mit STANDORT." Keine Produktbegriffe.
3. Instagram-Einstellung prüfen: Mindestalter für das Konto auf 18 setzen, falls für das
   Profi-Konto angeboten. **[Annahme: Funktion vorhanden, bitte in den Einstellungen prüfen]**
4. Ort "Trier" bei jedem Reel setzen.

## Sendeplan

| Tag | Uhrzeit | Vorlage | Warum |
|---|---|---|---|
| Dienstag | 09:30 | Standortsuche (jede Woche) | Di bis Do sind laut mehreren Tool-Auswertungen die stärksten Tage. Kioske und Tankstellen sind morgens erreichbar, Gastronomen vor dem Mittagsgeschäft |
| Donnerstag | 19:00 | Team oder Jugendschutz (abwechselnd) | Abendfenster laut Metricool am stärksten |
| Sonntag | 18:00 | Community oder Alltag (abwechselnd) | Testplatz: freie Zeit, lokale Fragen laden zum Kommentieren ein. Wird nach Woche 4 mit den eigenen Insights überprüft |

Die Uhrzeiten sind Startwerte aus Anbieterdaten (keine Studie nur für Deutschland). Nach
4 Wochen gelten die eigenen Insights.

Trial Reels: Das Donnerstag-Video jeder zweiten Woche zuerst als Trial Reel posten
(nur Nicht-Follower). Läuft es besser als der Schnitt, normal teilen.

## Rotation über 4 Wochen

> **Nachtrag Hauptagent (05.12.2026):** Nach der Vorprüfung von `recht` (REGELN_STAND.md, Abschnitt 3)
> hat Jugendschutz das Risiko **hoch** (ähnelt BGH I ZR 137/09) und läuft erst nach Anwaltsfreigabe.
> Die Jugendschutz-Plätze sind durch Alltag/Community ersetzt. "Nachts"/"24/7" sind Grenzwörter
> (Verfügbarkeit = Verkaufsförderung), daher kein "POV 3 Uhr nachts". Die Pipeline setzt das in
> `einstellungen.json` → `wochenplan` um.

| Woche | Di 09:30 Standortsuche | Do 19:00 | So 18:00 |
|---|---|---|---|
| 1 | Flächen-Steckbrief: "Wir suchen Flächen in Trier" | Team: Aufbau im Zeitraffer | Community: "Ratet mal, wo in Trier das ist" |
| 2 | Standort-Check in 3 Schritten | Alltag: Dinge, die nur Automatenbetreiber verstehen (Trial Reel) | Standortsuche: Vorher/Nachher Fläche |
| 3 | Vorher/Nachher Standort | Team: Satisfying Wartung | Community: Moselufer oder Petrisberg? |
| 4 | "Gastronomen in Trier, kurze Frage" | Alltag: Mein größter Fehler als Gründer (Trial Reel) | Community: Lieblingsplatz in Trier |

Hooks, Captions, Hashtags und Szenentexte: `vorlagen/hook_bank.json`. Pro Post höchstens
5 Hashtags (Instagram-Limit), immer `#trier` dabei. Jede Standortsuche-Caption endet mit der
Bitte, das Video an jemanden mit Fläche weiterzuleiten, weil Sends das stärkste Reichweitensignal
sind.

## Was Kai pro Woche liefert

**Zeitbedarf [Schätzung]:** 30 bis 45 Minuten Fotos, 10 Minuten Freigabe, DMs beantworten nach
Bedarf. Den Rest baut die Pipeline.

Fotos hochkant (9:16), bei Tageslicht oder gut beleuchtet, je Motiv 2 bis 3 Varianten:

| Woche | Fotos |
|---|---|
| 1 | 3 freie Flächen/Ecken in Trier (Beispielmotive, nicht fremde Betriebe erkennbar); 5 bis 8 Fotos eines Aufbaus in Reihenfolge; 2 Trierer Ortsdetails für das Rätsel |
| 2 | Maßband an einer Wand, Steckdose, Zugang (für die 3 Schritte); 1 Foto vom Ausweis-/Kartenleser **ohne** Display-Inhalt; 3 Nachtfotos: Straße, Werkzeug, Gehäuse von außen |
| 3 | 1 Vorher-Foto und 1 Nachher-Foto vom gleichen Standpunkt; 4 Nahaufnahmen Wartung (Glas abziehen, Schraube, Kabelbündel); 2 Fotos Moselufer und Petrisberg |
| 4 | 2 Fotos von Kai unterwegs (Auto, Werkzeug, Gesicht optional); 2 Fotos Lager oder Werkstatt ohne Ware; 1 Bürofoto (Plan, Karte, Notizbuch) |

**Was nie auf ein Foto darf:**
- Ware, Verpackungen, Produktfronten, Markenlogos von Produkten, Displays mit Inhalt, Preise
- Rauch oder Dampf, Personen beim Konsum
- Personen unter 18, erkennbare Gesichter ohne Einwilligung, Kennzeichen
- Fremde Betriebe ohne deren Erlaubnis

Fotos landen in `JK24_Social_Pipeline/eingabe/fotos/` (Unterordner je Woche, z. B. `woche_01`).

## Messen: was wir wöchentlich notieren

Jeden Montag 5 Minuten, aus den Instagram-Insights je Reel:

| Kennzahl | Wo in Instagram | Wofür |
|---|---|---|
| **Anfragen Standortpartner** | DMs, Mail, Telefon: von Kai gezählt | **Erfolgszahl** |
| Profilbesuche | Insights des Reels | Zeigt Interesse am Betrieb |
| Sends (Teilen) je Reichweite | Insights: Teilen geteilt durch erreichte Konten | Stärkstes Reichweitensignal laut Mosseri |
| Durchschnittliche Watchtime | Insights | Ob das Video trägt |
| Skip-Rate (Absprung in 3 s) | Insights | Ob der Hook trägt |
| Saves | Insights | Ob der Inhalt nützlich ist |

Jede Anfrage bekommt eine Zeile: Datum, Betrieb, Ort, über welches Video, Ergebnis (Termin,
Absage, Standort). Bei jeder Anfrage fragen: "Wie sind Sie auf uns aufmerksam geworden?"
Erst diese Spalte zeigt, ob Instagram wirkt oder ob die direkte Ansprache die Anfragen bringt.

## Nach 4 Wochen nachsteuern

Realistische Erwartung **[Schätzung, keine Vergleichsdaten gefunden]**: 0 bis 3 Anfragen von
Standortpartnern in 4 Wochen. Ein neues lokales Konto braucht Zeit; das Profil wirkt vor allem als
Visitenkarte, wenn Kai Betriebe direkt anspricht.

| Befund nach 4 Wochen | Entscheidung |
|---|---|
| Mindestens 1 Anfrage über Instagram | Weiter so; Format des Videos, das die Anfrage brachte, verdoppeln |
| 0 Anfragen, aber Profilbesuche steigen und Sends je Reichweite über dem eigenen Schnitt | Standortsuche auf 2 Videos pro Woche erhöhen, Community kürzen; Profil bei jeder Direktansprache zeigen |
| 0 Anfragen, Skip-Rate hoch (Großteil springt in 3 s ab) | Hooks tauschen: nur die ersten 2 bis 3 Sekunden ändern, Rest gleich lassen, je Woche ein A/B-Paar über Trial Reels |
| 0 Anfragen, Reichweite fast nur bei Followern | Mehr Trial Reels, Community-Formate mit Trier-Bezug ausbauen, TikTok "In der Nähe" nach Ja von `recht` testen |
| Watchtime kurz bei Erklärformaten | Auf 15 bis 20 Sekunden kürzen |
| Eine Uhrzeit liegt klar unter den anderen | Diesen Platz verschieben (Kandidaten: Mi 12:00 oder Do 09:30) |
| Plattform schränkt Konto ein oder `recht` meldet Risiko | Sofort pausieren, Inhalte prüfen, nichts neu posten bis zur Klärung |

Entscheidungen trifft Kai; das Team bereitet die Auswertung am Montag nach Woche 4 vor.
