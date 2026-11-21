# Launch-Plan: VXBES Remote, 30 Tage

Stand: 21.11.2026. Für einen Gründer mit ca. 10 Stunden pro Woche (gesamt ca. 40 Stunden).

## Ziel in einer Zahl

**30 verkaufte Pro-Lizenzen in 30 Tagen** (Spanne realistisch 10 bis 60).
Bei Startpreis 14,99 € sind das grob 330 € Auszahlung (Spanne 110 bis 670 €), Rechnung siehe preise.md, `controller` bestätigt.
Gezählt wird nur Geld, das beim Zahlungsdienst als bezahlt und nicht erstattet steht. Besuche, Downloads, Upvotes und Aufrufe sind Frühindikatoren, kein Erfolg.

**[Annahme]** Die Spanne ist geschätzt, nicht belegt. Grundlage: eine Nischen-Software ohne Bekanntheit, Hauptkanal Reddit/Foren, übliche Kaufquoten bei Gratis-zu-Bezahlt-Modellen im niedrigen einstelligen Prozentbereich. Nach Woche 2 wird die Zahl mit echten Werten neu gesetzt.

## Voraussetzungen vor Tag 1 (Hauptagent und Kai)

- Website mit den Texten aus website-texte.md online, von `recht` geprüft.
- Kauf funktioniert (Zahlungsdienst, Lizenzschlüssel kommt per E-Mail an). Einmal selbst kaufen und erstatten.
- Hub-Download und Docker-Befehl getestet auf mindestens Raspberry Pi und einem Mac.
- **Ein 45-Sekunden-Demovideo** von echter Hand am echten Fernseher (Szene "Filmabend"). Das ist das wichtigste einzelne Material; es wird auf Reddit, in Foren, auf der Website und in Kurzvideos verwendet.
- **Messung ohne Tracker:** Je Kanal ein eigener Startpreis-Code (z. B. `REDDIT`, `FORUM`, `VIDEO`). Der Zahlungsdienst zeigt, welcher Code wie oft benutzt wurde. So weiß Kai, woher das Geld kommt, ohne Cookies oder Analyse-Skripte. [Annahme: Paddle und Lemon Squeezy bieten Rabattcodes mit Auswertung; vor dem Start prüfen]

## Drei Maßnahmen, sortiert nach erwartetem Umsatz je Stunde

### 1. Ein starker Beitrag je Fach-Community plus Antworten in passenden Threads (höchster Ertrag je Stunde)

| | |
|---|---|
| Aufwand | 12 Stunden in 30 Tagen (Beiträge schreiben 3 h, Kommentare beantworten 6 h, Threads suchen und antworten 3 h) |
| Kosten | 0 € |
| Erwartet | 15 bis 40 der Verkäufe [Annahme] |
| Nach 2 Wochen wirkt es, wenn | mindestens 1 Beitrag über 50 Upvotes oder 20 Kommentare hat **und** der Code `REDDIT`/`FORUM` mindestens 5-mal eingelöst wurde |

Reihenfolge (ein Beitrag pro Woche, nicht alle am selben Tag, damit Kai jeden Kommentar beantworten kann):
1. **r/selfhosted** (Woche 1): passt am besten (Docker, lokal, kein Konto).
2. **r/homeassistant** (Woche 2): Winkel "Fernbedienung, die auch der Rest der Familie versteht".
3. **Home-Assistant-Forum, Kategorie "Share your Projects!"** (Woche 2): https://community.home-assistant.io/c/projects
4. **r/fireTV** und **r/LGOLED** (Woche 3): Winkel Lautstärke-Weiterleitung und Tippen am Handy.
5. **Deutschsprachig** (Woche 3 bis 4): hifi-forum.de (Heimkino/Beamer), Home-Assistant-Community auf Deutsch, Beamer-Foren.
6. **Antworten** auf bestehende Fragen wie "Harmony-Ersatz?", "Fire-TV-Fernbedienung soll TV-Lautstärke regeln", "Fernbedienungs-App ohne Werbung". Nur antworten, wenn VXBES die Frage wirklich löst, und offen sagen, dass Kai der Entwickler ist.

**Regeln, die über Erfolg entscheiden**
- Die Regeln jeder Community vorher lesen. Die aktuellen Selbstwerbungsregeln von r/homeassistant und r/selfhosted konnte ich nicht abrufen [nicht geprüft]. Viele Communities erlauben Eigenwerbung nur, wenn man auch sonst mitredet. Kai sollte ab sofort ein paar ehrliche Antworten in diesen Subreddits schreiben, damit sein Konto nicht neu und leer wirkt.
- Immer offenlegen: "Ich habe das gebaut." Bei bezahlter Software klar sagen, was gratis ist.
- Erste Zeile ist das Problem, nicht das Produkt. Preis erst im Text, nicht im Titel.

**Fertiger Beitrag (r/selfhosted, Englisch, weil die Community englisch ist)**

Titel: *I built a local-only universal remote for TVs, streaming sticks, projectors and lights – no cloud, no account*

> My living room had five remote apps, each with its own account. So I built a small hub that runs in Docker on a Pi or NAS and talks to devices directly on the LAN: LG webOS, Samsung Tizen, Sony Bravia, Fire TV, Android/Google TV, Roku, PJLink projectors, Hue, WiZ, Govee LAN, Shelly, Tasmota, Yeelight, plus Home Assistant for IR and the rest.
>
> The phone app is a web app you pin to your home screen. One tap scenes ("movie night": TV on, HDMI 2, Fire TV, lights 20 %), volume forwarding (Fire TV remote controls the TV volume), type on your phone instead of arrow keys.
>
> No account, no telemetry, nothing leaves your network. Free for up to 3 devices; Pro is a one-time purchase (no subscription) for unlimited devices and scenes.
>
> Honest limits: no IR without an IR blaster via Home Assistant; PlayStation is power/status only.
>
> Demo video: [Link] · Docker: [Befehl] · Site: [Link]
>
> I'm the developer. Happy to hear which devices you'd want next.

**Fertiger Beitrag (deutschsprachiges Forum)**

Titel: *Lokale Fernbedienungs-App für TV, Fire TV, Beamer und Licht, ohne Cloud – Feedback gesucht*

> Ich hatte für Fernseher, Fire TV, Beamer und Hue jeweils eine eigene App mit eigenem Konto. Deshalb habe ich VXBES Remote gebaut: Ein kleiner Hub läuft im Heimnetz (Mac, Windows, Linux oder Docker auf Pi/NAS) und steuert die Geräte direkt. Am Handy gibt es pro Gerät die passende Fernbedienung, dazu Szenen mit einem Tipp (z. B. TV an, HDMI 2, Fire TV, Licht 20 %) und Lautstärke-Weiterleitung.
>
> Kein Konto, keine Cloud, keine Werbung. Bis 3 Geräte gratis, Pro einmalig ohne Abo.
> Grenzen: Infrarot nur über einen IR-Sender in Home Assistant, PlayStation nur Einschalten und Status.
>
> Video: [Link] · Seite: [Link]
> Ich bin der Entwickler und freue mich über Rückmeldungen, welche Geräte noch fehlen.

### 2. Kurzvideos über die vorhandene Pipeline (mittlerer Ertrag, baut über Wochen auf)

| | |
|---|---|
| Aufwand | 14 Stunden (Clips filmen 6 h an zwei Abenden, Pipeline einrichten 3 h, Kommentare 5 h) |
| Kosten | 0 € |
| Erwartet | 0 bis 15 Verkäufe in den ersten 30 Tagen [Annahme]; Kurzvideos brauchen meist mehrere Wochen, bevor ein Clip trägt |
| Nach 2 Wochen wirkt es, wenn | mindestens 1 von 7 Videos deutlich über dem Schnitt der anderen liegt (doppelte Aufrufe) **und** Code `VIDEO` mindestens 2-mal eingelöst ist. Sonst Zeit auf Maßnahme 1 verschieben |

**Wichtig, bitte vorher entscheiden (Kai):** Die vorhandene Pipeline postet auf Kanälen mit anderem Thema [Annahme aus dem Repo-Namen; `brain/GEDAECHTNIS.md` und `content/strategy.json` waren in dieser Cloud-Sitzung nicht vorhanden, ich konnte nicht prüfen, was dort funktioniert hat]. Ein Fernbedienungs-Video vor einem Publikum, das etwas anderes abonniert hat, bringt wenig. Empfehlung: eigene VXBES-Konten anlegen und die Pipeline zusätzlich dorthin posten lassen. Das braucht Kais Freigabe.

**Was die Pipeline nicht kann:** echte Aufnahmen. Die Videos wirken nur mit echter Hand und echtem Fernseher, der reagiert. Kai filmt an zwei Abenden je ca. 15 kurze Clips (Hochformat, dunkles Wohnzimmer, Fernseher und Licht im Bild), die Pipeline baut daraus Videos mit Text und Ton.

**Kennzeichnung:** Eigene Produktwerbung auf eigenem Kanal. TikTok und Instagram verlangen bei Werbung für das eigene Unternehmen den Schalter für Werbeinhalte. Vor dem ersten Video an `recht`.

**Postingplan:** 1 Video pro Tag ab Tag 8 (wenn Demo und Website stehen), insgesamt ca. 21 Videos, die 10 Ideen unten in zwei Varianten (Deutsch, Englisch) plus Wiederholungen der zwei stärksten.

**10 Video-Ideen (jeweils 15 bis 30 Sekunden)**

| # | Hook (erste 2 Sekunden, Texteinblendung) | Inhalt | Schlussbild |
|---|---|---|---|
| 1 | "Filmabend in einem Tipp." | Dunkles Zimmer, Daumen tippt, Fernseher geht an, Eingang wechselt, Fire TV startet, Licht dimmt auf 20 % | "Ein Tipp. Alles an." |
| 2 | "5 Apps. 5 Konten. Oder eine." | Schnelle Schnitte: Handy mit vielen App-Symbolen, dann nur VXBES | Claim |
| 3 | "Die Fire-TV-Fernbedienung regelt jetzt meinen Fernseher." | Lautstärketaste drücken, Lautstärke am TV geht hoch | "Lautstärke-Weiterleitung" |
| 4 | "Nie wieder Passwörter mit Pfeiltasten tippen." | Links: Pfeiltasten auf Bildschirmtastatur. Rechts: am Handy tippen, Text erscheint sofort | Claim |
| 5 | "Mein Raspberry Pi ist jetzt meine Fernbedienung." | Pi in der Hand, ein Docker-Befehl, Handy findet Geräte | "Läuft lokal. Ohne Cloud." |
| 6 | "Fernbedienung weg? Egal." | Sofa-Ritzen werden durchsucht, Schnitt, Handy aus der Tasche, TV aus | Claim |
| 7 | "Beamer-Kino mit einem Tipp." | Rollladen runter, Beamer an, Licht aus | Claim |
| 8 | "Gute Nacht, Wohnzimmer." | Ein Tipp, alle Bildschirme und Lampen gehen aus | "Gute Nacht"-Szene |
| 9 | "Was meine Fernbedienungs-App NICHT kann." | Ehrlich: kein IR ohne Zusatzgerät, PlayStation nur Einschalten. Dann: was sie kann | "Gratis ausprobieren" |
| 10 | "Ich habe meine eigene Fernbedienungs-App gebaut." | Kai (ohne Gesicht möglich, nur Hände) zeigt in 20 Sekunden, warum: ein Abend, an dem nichts zusammenpasste | Link in Bio |

Keine Herstellerlogos groß im Bild, Fremdoberflächen (Startbildschirme) unscharf. Videos zeigen keine Vergleiche mit namentlich genannten anderen Apps.

### 3. Kurze Gratis-Anleitung "Lautstärke und Filmabend mit Fire TV und LG" als Suchtreffer (langsam, aber dauerhaft)

| | |
|---|---|
| Aufwand | 4 Stunden (eine Seite auf der Website, ein Beitrag im deutschsprachigen Forum, der darauf verweist) |
| Kosten | 0 € |
| Erwartet | 0 bis 5 Verkäufe in 30 Tagen, danach laufend [Annahme] |
| Nach 2 Wochen wirkt es, wenn | die Seite in den Server-Logs (ohne Cookies) überhaupt Besuche aus Suchmaschinen hat. Verkäufe sind hier nach 2 Wochen noch nicht zu erwarten |

Nur machen, wenn nach Maßnahme 1 und 2 noch Zeit bleibt. Themen mit klarer Kaufabsicht: "Fire-TV-Fernbedienung TV-Lautstärke regeln geht nicht", "Harmony-Ersatz ohne Cloud", "Beamer per Handy steuern PJLink".

## Wochenplan (ca. 10 Stunden pro Woche)

| Woche | Was | Stunden |
|---|---|---|
| 1 (Tag 1 bis 7) | Demovideo drehen (2 h), Clips für Kurzvideos filmen (3 h), Beitrag r/selfhosted + Kommentare (3 h), Konten für VXBES-Kurzvideos anlegen, Pipeline anbinden (2 h) | 10 |
| 2 (Tag 8 bis 14) | Beitrag r/homeassistant + HA-Forum, Kommentare (4 h), Pipeline postet täglich, Kommentare unter Videos (2 h), Support-Mails (2 h), **Auswertung Tag 14** (1 h), zweiter Clip-Dreh nach dem, was funktioniert (1 h) | 10 |
| 3 (Tag 15 bis 21) | r/fireTV, r/LGOLED, hifi-forum.de (4 h), Antworten in Harmony-Ersatz-Threads (2 h), Support (2 h), Videos (2 h) | 10 |
| 4 (Tag 22 bis 30) | Gratis-Anleitung (4 h), Kommentare und Support (3 h), Ende Startpreis ankündigen in eigenen Beiträgen (1 h), Abschluss-Auswertung (2 h) | 10 |

## Kennzahlen

| Kennzahl | Woher | Ziel nach 30 Tagen | Zählt als Umsatz? |
|---|---|---|---|
| **Bezahlte Pro-Lizenzen (abzüglich Erstattungen)** | Zahlungsdienst | 30 (10 bis 60) | **Ja, nur diese und der ausgezahlte Betrag** |
| Ausgezahlter Betrag in € | Kontoeingang | ca. 330 € (110 bis 670 €) | Ja |
| Einlösungen je Kanal-Code | Zahlungsdienst | zeigt, welcher Kanal Geld bringt | Ja (Zuordnung) |
| Erstattungsquote | Zahlungsdienst | unter 10 % | Hinweis auf falsche Erwartungen |
| Hub-Downloads / Docker-Pulls | Download-Server, Docker-Registry | Frühindikator | Nein |
| Kommentare mit Gerätewünschen | Reddit, Foren, Videos | Liste für den Hauptagenten | Nein |
| Aufrufe, Upvotes, Follower | Plattformen | nur zum Vergleich der Videos untereinander | Nein |

**Auswertung Tag 14 (1 Stunde):** Welcher Code hat Geld gebracht? Dorthin die Stunden der Wochen 3 und 4. Kanal ohne eine einzige Einlösung bekommt keine weitere Zeit.

## Vor dem Start an `recht`

- Website-Texte und Preise (siehe Liste in website-texte.md und preise.md).
- Kennzeichnung der Kurzvideos als Werbung für das eigene Produkt.
- Reddit- und Foren-Beiträge: Offenlegung als Entwickler (ist eingebaut), keine Vergleiche mit namentlich genannten Wettbewerbern.

## Grafik-Aufträge an `grafik`

- Vorschaubild für Reddit- und Forenbeiträge (16:9, dunkel, Handy mit Szene "Filmabend", Claim).
- Endkarte für Kurzvideos (9:16, Claim gold, "Gratis ausprobieren", Website-Adresse).
- App-Symbol und Social-Profilbild für die VXBES-Konten.
