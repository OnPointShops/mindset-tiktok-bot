# Preise: VXBES Remote

Stand: 21.11.2026. Wettbewerbspreise und Quellen: wettbewerb.md.

## Empfehlung in einem Satz

**Gratis-Basis für immer, VXBES Remote Pro einmalig 19,99 € (inkl. MwSt.) pro Haushalt, zum Start 14,99 € für die ersten 30 Tage. Kein Abo.**

## Warum so

| Vergleich | Preis | Was es für VXBES heißt |
|---|---|---|
| Hersteller-Apps (ThinQ, SmartThings, Fire TV, Google Home) | 0 € | Eine einzelne Fernbedienung darf nichts kosten. Die Basis muss gratis sein, sonst ist der erste Eindruck "die anderen können das umsonst". |
| Unified Remote Vollversion | 4,99 $ einmalig | Untergrenze für "lokale Steuer-App, einmal zahlen". VXBES kann deutlich mehr (viele Marken, Szenen, Licht). |
| Store-Apps mit Abo (z. B. Smartify) | 2,99 $ pro Woche | Wochenabos werden in den Bewertungen beschimpft. Ein klares "einmal zahlen" ist Verkaufsargument. |
| SofaBaton X1S / X2 | ca. 180 bis 380 $ | Obergrenze aus Sicht des Ex-Harmony-Kunden. 19,99 € wirkt daneben fast geschenkt, ohne billig zu sein. |
| Homey Pro / Home Assistant Green | 449 € / 179 € | Wer schon so ein Gerät hat, hat bereits Geld fürs Smart Home ausgegeben und zahlt für ein gutes Bedien-Erlebnis. |

**Warum kein Abo:** Ein Abo bräuchte einen laufenden Gegenwert (Cloud, Fernzugriff). Den gibt es bewusst nicht. Ein Abo für eine lokale App widerspricht dem Kernversprechen und der Stimmung in Zielgruppe 1.
**Warum nicht 9,99 €:** Bei Ein-Mann-Software ist die Zahl der Käufer der Engpass, nicht der Preis. Halbe Preise brauchen doppelt so viele Käufer und doppelt so viel Support. [Annahme, Standardargument]
**Warum nicht 29,99 €:** Gegen die Gratis-Hersteller-Apps im Kopf des Käufers zu weit weg, solange es keine nativen Apps gibt. Nach Erscheinen der nativen Apps neu prüfen.

## Was gratis ist und was Pro kostet

Grundsatz: Gratis muss allein nützlich sein (sonst kein Weiterempfehlen), Pro bezahlt man für das, was keine Hersteller-App kann.

| Funktion | Gratis | Pro |
|---|---|---|
| Automatische Gerätesuche | ja | ja |
| Fernbedienung je Gerät (Steuerkreuz, Lautstärke, Ziffern, Medien, Apps, Eingänge) | **bis 3 Geräte** | unbegrenzt |
| Text am Handy tippen | ja | ja |
| Touchpad als Mauszeiger (LG) | ja | ja |
| Vibration, Favoriten | ja | ja |
| **Szenen** ("Filmabend") | 1 Szene zum Ausprobieren | unbegrenzt |
| **Lautstärke-Weiterleitung** | nein | ja |
| Home-Assistant-Anbindung (IR, Klima, Rollläden) | nein | ja |
| Haushalts-PIN, mehrere Handys | ja (ein Hub, beliebig viele Handys) | ja |
| Updates | Fehlerbehebungen | alle Updates der Version 1.x |

**Hinweis an den Hauptagenten:** "3 Geräte" deckt den typischen Fall TV + Stick + 1 Lampe ab und macht trotzdem Lust auf mehr. Licht-Geräte (einzelne Lampen) zählen sonst schnell hoch; Vorschlag: eine Hue-Bridge zählt als ein Gerät, einzelne WLAN-Lampen je ein Gerät. Bitte technisch entscheiden.

## Start-Aktion

- 14,99 € statt 19,99 € für 30 Tage ab Launch, **mit festem Enddatum** auf der Website.
- **Rechtlich prüfen (`recht`):** Wer einen Preis als "statt 19,99 €" bewirbt, muss nach § 11 PAngV den niedrigsten Preis der letzten 30 Tage angeben. Bei einem neuen Produkt gab es keinen Vorpreis. Sicherer: "Startpreis 14,99 € bis 31.12.2026, danach 19,99 €" ohne Streichpreis. Keine "nur noch X Stück"-Behauptungen.

## Wie bezahlt wird (Vorschlag)

- Zahlungsdienst als "Merchant of Record" (Paddle oder Lemon Squeezy). Beide verlangen laut Vergleichsseiten 5 % + 0,50 $ je Verkauf und kümmern sich als Verkäufer um die Umsatzsteuer in allen EU-Ländern. Offizielle Preisseiten vor der Entscheidung selbst prüfen; eine Quelle nennt bei Lemon Squeezy 1,5 % Aufschlag für Auslandsverkäufe.
  Quellen: https://dodopayments.com/blogs/paddle-vs-lemon-squeezy/ · https://dev.to/jettfu/stripe-vs-paddle-vs-lemon-squeezy-fee-comparison-2026-2c77 · https://resources.rework.com/de/tools/billing-revenue/paddle-vs-lemon-squeezy
- Käufer bekommt einen Lizenzschlüssel per E-Mail, gibt ihn im Hub ein, der Hub prüft ihn **offline** (signierter Schlüssel). So bleibt "ohne Cloud" wahr.
- Später, mit nativen Apps: Apple und Google verlangen für Freischaltungen in der App ihren eigenen Bezahlweg (in der Regel 15 % im Programm für kleine Entwickler). [Annahme, Regeln vor Store-Start prüfen] Den Preis dort gleich halten, damit niemand sich benachteiligt fühlt.

## Muss der `controller` rechnen

1. **Was bei Kai je Verkauf ankommt.** Grobe Schätzung [Annahme]: 19,99 € brutto, davon 3,19 € Umsatzsteuer (DE 19 %), Gebühr ca. 1,45 € (5 % + 0,50 $) → ca. **15,30 €**. Bei 14,99 €: ca. **11,10 €**. Bitte exakt mit dem gewählten Anbieter und Umsatzsteuersätzen anderer EU-Länder rechnen.
2. **Ab wie vielen Verkäufen sich der Aufwand lohnt.** Kosten: Domain, Website-Hosting, ggf. Apple Developer (99 $/Jahr) und Google Play (einmalig 25 $) für die nativen Apps, Support-Zeit pro Käufer.
3. **Support-Last:** Annahme 1 von 10 Käufern schreibt einmal, 15 Minuten je Fall. Bei 100 Käufern rund 2,5 Stunden. Bei Kais 10 Stunden pro Woche ist das der eigentliche Preis des Erfolgs.
4. **Rückerstattungen:** Vorschlag 14 Tage Geld zurück ohne Begründung (Vertrauen bei unbekannter Marke). Kosten: Anteil Erstattungen plus nicht erstattete Gebühren.
5. **Steuern:** Ob Kai Kleinunternehmer ist und wie die Auszahlungen des Zahlungsdienstes zu verbuchen sind, gehört zu `steuern`.

## Muss `recht` prüfen

- Preisangaben immer als Endpreis inkl. MwSt. (PAngV).
- Startpreis ohne Streichpreis oder mit 30-Tage-Regel (§ 11 PAngV).
- Widerrufsrecht bei digitalen Inhalten (Erlöschen nur mit ausdrücklicher Zustimmung und Bestätigung, § 356 Abs. 5 BGB) und Text für den Bestellablauf.
- Updatepflicht bei digitalen Produkten (§ 327f BGB): Was heißt "alle Updates der Version 1.x" rechtlich, und wie lange muss Kai Sicherheits-Updates liefern.
