# Positionierung: VXBES Remote

Stand: 21.11.2026. Grundlage: wettbewerb.md.

## Zielgruppen (nach Kaufwahrscheinlichkeit sortiert)

**1. Heimnetz-Bastler mit Raspberry Pi, NAS oder Home Assistant (Kern, Start hier)**
- Haben das Gerät für den Hub schon, Docker ist Alltag. Die größte Hürde des Produkts fällt weg.
- Wollen lokal, ohne Cloud, ohne Konto. Zahlen für gute Software einmalig, hassen Abos.
- Problem: Ihr Haushalt benutzt Home Assistant nicht als Fernbedienung. Sie suchen etwas, das Partner, Kinder und Gäste verstehen.
- Wo: r/homeassistant, r/selfhosted, r/raspberry_pi, Home-Assistant-Forum, deutschsprachige Foren.
- **[Annahme]** Größe nicht beziffert. Diese Gruppe kauft zuerst und empfiehlt weiter.

**2. Ex-Harmony-Nutzer und Heimkino-Haushalte**
- Mehrere Geräte (TV, Stick, Beamer, Soundbar, Licht), wollen "Aktivitäten" wie früher.
- Wollen keine 300 bis 380 $ für eine SofaBaton X2 ausgeben oder wollen nicht schon wieder von einer Firmen-Cloud abhängen.
- Wo: r/hometheater, r/fireTV, hifi-forum.de, Beamer-Gruppen.
- Ehrlich: Wer viele reine Infrarot-Geräte hat, ist bei SofaBaton besser aufgehoben.

**3. Genervte Nutzer von Werbe-Fernbedienungs-Apps (später, erst mit nativen Apps)**
- Groß, aber die Web-App plus Hub ist für sie heute zu viel Technik. Erst mit Store-Apps und Ein-Klick-Hub ansprechen.

## Kernversprechen

> **Alle Geräte im Wohnzimmer in einer App. Ein Tipp für den Filmabend. Ohne Cloud, ohne Konto, ohne Werbung.**

Drei Belege, die das tragen:
1. Steuert direkt (nicht per Infrarot-Nachbau) Fernseher, Streaming-Sticks, Beamer und Licht vieler Marken.
2. Szenen über Markengrenzen: TV an, HDMI 2, Fire TV starten, Licht auf 20 %.
3. Der Hub läuft bei dir zu Hause. Keine Daten verlassen das Heimnetz.

Was wir **nicht** versprechen: "ersetzt jede Fernbedienung", "für immer", "funktioniert mit allem". Infrarot nur mit Zusatzgerät, PlayStation nur eingeschränkt.

## Claim: drei Vorschläge

| # | Claim | Stärke | Schwäche |
|---|---|---|---|
| A | **Ein Tipp. Alles an.** | Kurz, zeigt sofort den Nutzen (Szenen), funktioniert in Videos als Schlussbild | Sagt nichts über "lokal" |
| B | **Dein Wohnzimmer. Deine Regeln. Keine Cloud.** | Trifft Zielgruppe 1 genau, Haltung passt zur dunklen, selbstbewussten Marke | Länger; "Keine Cloud" muss technisch stimmen (Hub prüft keine Updates im Netz? siehe unten) |
| C | **Die Fernbedienung, die dir gehört.** | Spielt den Harmony-Schmerz und den Abo-Ärger | Klingt nach Hardware |

**Empfehlung: A als Claim, B als Unterzeile.**
"Ein Tipp. Alles an." steht im Hero, auf dem App-Startbildschirm und am Ende jedes Videos. "Lokal. Ohne Cloud. Ohne Konto." steht direkt darunter.

**Vor Veröffentlichung klären (Hauptagent):** "Ohne Cloud" und "ohne Tracker" sind Tatsachenbehauptungen. Sie stimmen nur, wenn Hub, Web-App und Website keine externen Dienste laden (Schriften von Google, Analyse-Skripte, Update-Abfrage, Lizenzprüfung beim Zahlungsanbieter). Lizenzprüfung bitte offline per signiertem Schlüssel lösen, sonst muss der Satz lauten "nur zur einmaligen Lizenz-Aktivierung". Die Website darf keine Google Fonts von Google-Servern laden, sonst widerspricht sie dem eigenen Versprechen.

## Tonalität

Marke: fast schwarzer Grund, Gold für Wertigkeit, Neon Cyan (verbunden, aktiv) und Magenta (Power). Das ist Heimkino bei Nacht.

**So klingt VXBES**
- Ruhig und sicher. Kurze Sätze. Erst das Ergebnis, dann die Technik.
- Konkret statt groß: "TV an, HDMI 2, Licht 20 %" statt "revolutionäres Erlebnis".
- Ehrlich bei Grenzen. Das ist bei Technik-Publikum ein Verkaufsargument.
- Du-Form. Ein wenig Nacht und Kino in der Wortwahl ("Licht runter", "Bühne frei"), nie Clown.

**So klingt VXBES nicht**
- Keine Superlative ("beste", "ultimative", "Nr. 1").
- Keine Seitenhiebe auf Hersteller oder andere Apps mit Namen. Unterschiede sachlich zeigen.
- Keine Emojis im Fließtext, keine Ausrufezeichen-Ketten.

**Beispiele**
| Statt | Besser |
|---|---|
| "Die ultimative Universal-Fernbedienung!" | "Fernseher, Fire TV und Licht. Eine App." |
| "Super einfach einzurichten!" | "Hub starten, Handy öffnen, Geräte werden gefunden." |
| "Funktioniert mit allen Geräten" | "Kompatibel mit vielen Fernsehern, Streaming-Sticks, Beamern und Lampen. Die Liste steht unten." |

**Bildsprache (Auftrag für `grafik`)**: Handy in dunklem Wohnzimmer, Bildschirmlicht als Cyan-Kante, ein goldener Tipp-Moment, danach geht das Licht auf 20 % und der Fernseher an. Keine Herstellerlogos, keine erkennbaren Fremdoberflächen (z. B. Fire-TV-Startbildschirm unscharf oder eigener Platzhalter).
