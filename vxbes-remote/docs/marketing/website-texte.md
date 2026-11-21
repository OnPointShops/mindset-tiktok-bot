# Website-Texte: VXBES Remote

Stand: 21.11.2026. Fertig zum Einbauen. Abschnitte in Seitenreihenfolge.
Regeln: keine Superlative, keine Fremdlogos, fremde Marken nur beschreibend ("kompatibel mit"). Vor Veröffentlichung geht die Seite an `recht` (Punkte am Ende).
Platzhalter in [eckigen Klammern] füllt der Hauptagent.

---

## Seitentitel und Beschreibung (für Suchmaschinen)

- **Title:** VXBES Remote – Fernseher, Streaming und Licht in einer App
- **Meta-Description:** Steuere Fernseher, Streaming-Sticks, Beamer und Licht vieler Marken mit dem Handy. Szenen mit einem Tipp. Läuft lokal in deinem Heimnetz, ohne Cloud und ohne Konto.

---

## 1. Hero

**Ein Tipp. Alles an.**

Fernseher, Streaming-Stick, Beamer und Licht in einer App. Lokal in deinem Heimnetz. Ohne Cloud, ohne Konto, ohne Werbung.

[Knopf, gold] **Kostenlos starten**
[Knopf, Umriss] So funktioniert's

Kleingedruckt unter den Knöpfen: Gratis für bis zu 3 Geräte. Pro einmalig 19,99 €, kein Abo.

---

## 2. Nutzen (drei Kacheln)

**Eine App statt fünf**
Fernseher, Fire TV, Beamer und Lampen auf einem Bildschirm. Keine Hersteller-Konten, kein Wechseln zwischen Apps.

**Filmabend mit einem Tipp**
Fernseher an, HDMI 2, Streaming-App starten, Licht auf 20 %. Du legst die Schritte einmal fest, danach reicht ein Tipp.

**Bleibt bei dir zu Hause**
Der VXBES Hub läuft auf deinem Rechner, Raspberry Pi oder NAS. Befehle gehen direkt an deine Geräte. Nichts davon läuft über unsere Server.

---

## 3. Funktionen

- **Geräte finden sich selbst.** Der Hub sucht im Heimnetz und zeigt, was er steuern kann.
- **Die passende Fernbedienung für jedes Gerät.** Steuerkreuz, Lautstärke, Programme, Ziffern, Medientasten, Apps und Eingänge. Nur die Tasten, die das Gerät wirklich kennt.
- **Tippen statt Pfeiltasten.** Suchbegriff oder Passwort am Handy schreiben, er landet direkt im Fernseher.
- **Touchpad als Mauszeiger.** Bei kompatiblen LG-Fernsehern wischst du den Zeiger übers Bild.
- **Szenen.** Mehrere Schritte über verschiedene Geräte, gestartet mit einem Tipp.
- **Lautstärke-Weiterleitung.** Die Lautstärketasten deines Streaming-Sticks regeln den Fernseher. Eine Fernbedienung reicht.
- **Favoriten.** Die Tasten, die du ständig brauchst, oben auf dem Startbildschirm.
- **Spürbare Tasten.** Kurze Vibration bei jedem Druck, wenn dein Handy das unterstützt.
- **Haushalts-PIN.** Nur wer die PIN kennt, kann im Heimnetz steuern. Gut bei Gästen im WLAN.

---

## 4. Kompatible Geräte

Überschrift: **Kompatibel mit vielen Geräten, die du schon hast**

**Fernseher**
- LG-Fernseher mit webOS
- Samsung-Fernseher mit Tizen
- Sony-Bravia-Fernseher

**Streaming und Android-Geräte**
- Amazon Fire TV (Sticks, Cube, Fire-TV-Fernseher)
- Geräte mit Android TV oder Google TV, auch Android-Beamer
- Roku-Geräte

**Beamer**
- Beamer mit PJLink-Netzwerksteuerung, unter anderem vieler Modelle von Epson, NEC, Panasonic, BenQ und Sony

**Spielkonsolen (Beta)**
- PlayStation 4 und PlayStation 5: Status anzeigen und einschalten. Weitere Steuerung ist nicht möglich, weil es dafür keine offene Schnittstelle gibt.

**Licht und Steckdosen**
- Philips Hue (über die Hue Bridge)
- WiZ
- Govee (mit aktivierter LAN-Steuerung)
- Shelly
- Geräte mit Tasmota
- Yeelight

**Computer**
- PCs und Macs per Wake-on-LAN einschalten

**Alles Weitere über Home Assistant**
- Infrarot-Geräte über einen IR-Sender, Klimageräte, Rollläden und mehr, sofern sie in deinem Home Assistant eingebunden sind.

Hinweis unter der Liste (klein):
Ob ein bestimmtes Modell unterstützt wird, hängt von seiner Netzwerkschnittstelle und Firmware ab. Probier es mit der Gratis-Version aus, bevor du kaufst. Alle genannten Marken gehören ihren Inhabern. VXBES ist mit keinem dieser Hersteller verbunden und wird von ihnen weder unterstützt noch geprüft.

---

## 5. So funktioniert's

**1. Hub starten**
Lade den VXBES Hub für Mac, Windows oder Linux, oder starte ihn per Docker auf Raspberry Pi oder NAS. Er läuft im Hintergrund und braucht kaum Strom.

**2. Handy verbinden**
Öffne die Adresse, die der Hub anzeigt, oder scanne den QR-Code. Leg die App auf deinen Home-Bildschirm. Kein Konto, keine E-Mail.

**3. Geräte übernehmen**
Der Hub zeigt, was er gefunden hat. Bestätige die Kopplung am Fernseher, wenn er danach fragt. Fertig.

---

## 6. Szenen-Beispiele

**Filmabend**
Fernseher an · HDMI 2 · Fire TV starten · Licht auf 20 %

**Konsole**
PlayStation einschalten · Fernseher auf HDMI 3 · Spielmodus · Licht Cyan

**Beamer-Kino**
Rollladen runter · Beamer an · Licht aus · Streaming-App öffnen

**Kinder ins Bett**
Fernseher aus · Flurlicht auf 10 % · Steckdose der Konsole aus

**Gute Nacht**
Alle Fernseher und Beamer aus · alles Licht aus

Zeile darunter: Szenen stellst du in der App zusammen. Ohne Programmieren.

---

## 7. Datenschutz-Versprechen

Überschrift: **Dein Wohnzimmer geht uns nichts an**

- **Kein Konto.** Du musst dich nirgends anmelden.
- **Keine Cloud.** Der Hub steuert deine Geräte direkt im Heimnetz. Befehle laufen nicht über unsere Server.
- **Keine Tracker, keine Werbung.** Die App sammelt keine Nutzungsdaten und zeigt keine Anzeigen.
- **Funktioniert ohne Internet.** Solange dein Heimnetz läuft, läuft VXBES. [Hauptagent: nur stehen lassen, wenn wirklich zutrifft, auch Lizenzprüfung]

Ausnahme, ehrlich gesagt: Beim Kauf von Pro verarbeitet unser Zahlungsdienstleister deine Zahlungsdaten. Details in der Datenschutzerklärung.

---

## 8. Preise

Überschrift: **Einmal zahlen. Kein Abo.**

**Gratis** – 0 €
- Bis zu 3 Geräte
- Alle Fernbedienungen, Tippen, Touchpad, Favoriten
- 1 Szene zum Ausprobieren
- Haushalts-PIN, beliebig viele Handys
[Knopf] Kostenlos starten

**Pro** – 19,99 € einmalig, inkl. MwSt.
- Unbegrenzt viele Geräte
- Unbegrenzt viele Szenen
- Lautstärke-Weiterleitung
- Anbindung an Home Assistant
- Alle Updates der Version 1.x
- Für deinen ganzen Haushalt (ein Hub)
[Knopf, gold] Pro kaufen

Zeile darunter: Startpreis 14,99 € bis [Datum]. 14 Tage Geld zurück, ohne Begründung. [`recht` prüfen, siehe preise.md]

---

## 9. FAQ

**Brauche ich ein Konto?**
Nein. Weder bei VXBES noch, für die Steuerung, bei den Geräteherstellern.

**Was ist der Hub, und warum brauche ich ihn?**
Ein kleines Programm, das in deinem Heimnetz läuft und die Befehle an deine Geräte schickt. Ein Handy allein kann viele Geräte nicht zuverlässig direkt erreichen, und Szenen sollen auch laufen, wenn dein Handy gesperrt ist.

**Worauf läuft der Hub?**
Auf Mac, Windows und Linux, oder per Docker auf Raspberry Pi und vielen NAS-Systemen. Das Gerät sollte eingeschaltet bleiben, solange du steuern willst.

**Gibt es eine App im App Store oder bei Google Play?**
Noch nicht. VXBES ist heute eine Web-App, die du auf den Home-Bildschirm legst. Sie fühlt sich an wie eine App. Native Apps für iPhone und Android sind in Arbeit; einen Termin nennen wir erst, wenn er feststeht.

**Funktioniert VXBES mit meinem Fernseher?**
Mit vielen Modellen von LG (webOS), Samsung (Tizen) und Sony Bravia, sofern sie im Netzwerk sind. Probier es gratis aus, bevor du kaufst.

**Kann VXBES Infrarot?**
Nicht von sich aus, denn Handys und Rechner haben meist keinen Infrarot-Sender. Mit einem IR-Sender, der in Home Assistant eingebunden ist, steuerst du auch ältere Geräte.

**Was geht mit der PlayStation?**
Status anzeigen und einschalten, als Beta. Mehr ist nicht möglich, weil es keine offene Schnittstelle gibt. Wir sagen das lieber vorher.

**Funktioniert es, wenn das Internet ausfällt?**
Ja, solange dein Heimnetz und der Hub laufen. [Hauptagent bestätigen]

**Was passiert, wenn es VXBES irgendwann nicht mehr gibt?**
Hub und App laufen bei dir zu Hause und brauchen keine Server von uns. Sie funktionieren weiter, solange deine Geräte ihre Schnittstellen nicht ändern. Neue Gerätemodelle und Anpassungen kommen dann allerdings nicht mehr.

**Kann die ganze Familie steuern?**
Ja. Jedes Handy im Heimnetz, das die Haushalts-PIN kennt, kann den Hub nutzen. Pro gilt für den ganzen Haushalt.

**Was bedeutet "Gerät" bei der Gratis-Grenze?**
Jedes Gerät, das in der App als eigene Fernbedienung erscheint, zum Beispiel ein Fernseher, ein Fire TV oder eine Lampe. [Hauptagent: Regel für Hue Bridge festlegen, siehe preise.md]

**Wie funktioniert die Lautstärke-Weiterleitung?**
Du legst fest, dass zum Beispiel die Lautstärketasten der Fire-TV-Fernbedienung in der App den Fernseher regeln. Dann brauchst du für Bild und Ton nur eine Fernbedienung.

**Ist das sicher in meinem WLAN?**
Der Hub ist nur im Heimnetz erreichbar und mit einer Haushalts-PIN geschützt. Wir empfehlen, ihn nicht ins Internet freizugeben.

**Wie bekomme ich Pro?**
Du kaufst eine Lizenz auf dieser Seite, bekommst einen Schlüssel per E-Mail und trägst ihn im Hub ein. Die Freischaltung gilt für deinen Hub.

**Kann ich Pro zurückgeben?**
Ja, innerhalb von 14 Tagen nach dem Kauf, ohne Begründung. Schreib uns an [Support-Adresse].

**Gibt es ein Abo?**
Nein. Pro zahlst du einmal.

---

## 10. Abschluss (Call-to-Action)

**Heute Abend: ein Tipp, und der Film läuft.**

Starte den Hub, öffne die App, probier es mit deinen Geräten aus. Kostenlos und ohne Anmeldung.

[Knopf, gold] **Kostenlos starten**

Kleingedruckt: Gratis für bis zu 3 Geräte · Pro einmalig 19,99 € · Kein Abo

---

## 11. Fußzeile

Impressum · Datenschutz · Widerrufsbelehrung · AGB · Support
Alle genannten Produkt- und Markennamen gehören ihren jeweiligen Inhabern und werden nur verwendet, um die Kompatibilität zu beschreiben.

---

## Vor Veröffentlichung an `recht`

1. Markennennung: Ist die Geräteliste als beschreibende Nutzung (§ 23 MarkenG) ausreichend abgesichert? "PlayStation", "Fire TV", "Philips Hue" als Wortmarken im Fließtext.
2. Tatsachenbehauptungen "keine Cloud", "keine Tracker", "funktioniert ohne Internet": müssen technisch zutreffen (Irreführung, § 5 UWG).
3. Preise: Endpreis inkl. MwSt., Startpreis-Formulierung (§ 11 PAngV).
4. "14 Tage Geld zurück" neben dem gesetzlichen Widerrufsrecht für digitale Inhalte: sauber trennen, damit es nicht als Werbung mit Selbstverständlichkeiten gilt.
5. "Alle Updates der Version 1.x" im Verhältnis zur gesetzlichen Aktualisierungspflicht (§ 327f BGB).
6. Pflichtseiten: Impressum, Datenschutzerklärung (Zahlungsdienst, Hosting), Widerrufsbelehrung, AGB/Lizenzbedingungen.
7. Website selbst: keine externen Schriften, kein Analyse-Skript ohne Einwilligung. Sonst widerspricht die Seite dem eigenen Datenschutz-Versprechen.
