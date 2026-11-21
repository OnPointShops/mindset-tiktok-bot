# Wirtschaftlichkeit: VXBES Remote

Stand: 21.11.2026. Erstellt vom `controller`. Grundlage: preise.md, launch-plan.md, Gebühren aus Websuche.

**Umsatz bisher: 0 €.** Es ist noch nichts verkauft. Alle Euro-Beträge für Verkäufe unten sind **Schätzungen** aus angenommenen Stückzahlen, kein Umsatz.

## Empfehlung in einem Satz

Als reine Web-App mit Einmalpreis über einen Merchant of Record starten (Paddle oder Stripe Managed Payments, **nicht Lemon Squeezy**), die Fixkosten unter 200 € halten, keine Marke und keine Store-Apps im Jahr 1 vorab bezahlen, und nach 30 Tagen anhand der echten Verkäufe entscheiden.

## Was geprüft ist und was angenommen ist

| Geprüft (Quelle unten) | Angenommen |
|---|---|
| Paddle 5 % + 0,50 $ je Verkauf, inkl. Steuer-Abwicklung | 1 $ = 0,86 € |
| Lemon Squeezy: neue Shops seit 16.11.2026 geschlossen, Zahlungen enden 31.03.2027 | Kundschaft überwiegend aus Deutschland (19 % USt) |
| Stripe Managed Payments: 3,5 % + normale Kartengebühr, in DE verfügbar | Stripe-Kartengebühr 1,5 % + 0,25 € (EWR-Standardkarte); Premium- und Auslandskarten teurer |
| DPMA: 290 € online für bis zu 3 Klassen | 5 % Erstattungen, Gebühr wird dabei nicht zurückgezahlt |
| Apple Small Business Program 15 %, Google Play 25 $ einmalig und 15 % (bzw. 10 % + 5 %) | Apple-Mitgliedschaft in Euro 99 €/Jahr (Euro-Preis nicht bestätigt) |
| .de-Domain ca. 5 €/Jahr (INWX) | Statisches Hosting und Hub-Download kostenlos (z. B. GitHub Pages/Releases; nicht geprüft) |
| | Produkt ist fertig; bisherige und noch nötige Entwicklungszeit ist **nicht** eingerechnet |

Direktabrufe von paddle.com, stripe.com, lemonsqueezy.com und dpma.de waren in dieser Sitzung gesperrt. Die Zahlen stammen aus Suchtreffern (teils offizielle Seiten, teils Vergleichsblogs). Vor der Anmeldung beim Zahlungsdienst die offizielle Preisseite selbst ansehen.

## 1. Was je Verkauf bei Kai ankommt (vor Einkommensteuer)

Rechnung: Bruttopreis minus Umsatzsteuer des Käuferlands minus Gebühr. Spalte "DE" = Käufer in Deutschland (19 %), "schlechtester EU-Fall" = Ungarn (27 %).

| Preis brutto | Weg | Gebühr | Bei Kai (DE) | Schlechtester EU-Fall |
|---|---|---|---|---|
| 14,99 € (Startpreis) | Paddle | 1,18 € | **11,42 €** | 10,62 € |
| 19,99 € | Paddle | 1,43 € | **15,37 €** | 14,31 € |
| 19,99 € | Stripe Managed Payments | ca. 1,25 € | 15,55 € | 14,49 € |
| 19,99 € | Stripe direkt + Stripe Tax, OSS selbst | ca. 0,65 € | 16,15 € | 15,09 € |
| 19,99 € | Apple / Google (15 %) | 2,52 € | 14,28 € | 13,38 € |
| 29,99 € | Paddle | 1,93 € | **23,27 €** | 21,68 € |
| 9,99 €/Jahr (Abo) | Paddle | 0,93 € | **7,47 € je Jahr** | 6,94 € |

**Lemon Squeezy fällt weg:** Laut mehreren Quellen nimmt es seit 16.11.2026 keine neuen Shops mehr an und stellt am 31.03.2027 den Zahlungsverkehr ein. preise.md muss angepasst werden.

**Stripe direkt lohnt sich nicht:** Es bringt rund 0,80 € mehr je Verkauf. Dafür muss Kai sich für OSS anmelden, jedes Quartal eine Meldung abgeben, den Wohnsitz jedes Käufers belegen und Rechnungen ausstellen. Außerhalb der EU (z. B. Großbritannien, Schweiz) gelten eigene Steuerregeln, um die er sich ebenfalls kümmern müsste. Bei 100 Verkäufen sind das rund 80 € mehr für geschätzt 6 bis 8 Stunden Arbeit im Jahr, also rund 10 bis 13 € je Stunde. Das lohnt sich nicht.
Eine Ausnahme könnte die Kleinunternehmerregelung sein: Dann fiele bei EU-Verkäufen unter bestimmten Grenzen eventuell gar keine Umsatzsteuer an, und bei Kai kämen ca. 19,30 € je Verkauf an. Das hängt von Kais Status und den Grenzen für Verkäufe ins EU-Ausland ab. **Das ist eine Frage an `steuern`, keine Empfehlung.**

## 2. Fixkosten Jahr 1

| Posten | Betrag | Nötig? |
|---|---|---|
| Domain(s) .de + .com | ca. 15 € | ja |
| E-Mail-Postfach für Support auf eigener Domain | ca. 0 bis 36 € | ja (Annahme) |
| Gewerbeanmeldung | ca. 20 bis 60 € je nach Gemeinde (Annahme) | ja, `steuern`/`recht` prüfen |
| Statisches Hosting, Hub-Download | 0 € (Annahme) | ja |
| Raspberry Pi als Testgerät (falls keiner da) | ca. 90 € (Annahme) | laut Launch-Plan ja |
| **Summe Web-Start** | **ca. 160 €** | |
| Marke DPMA, Klasse 9 + 42 | 290 € | nein, nicht in Jahr 1 vorab |
| Apple Developer Program | ca. 99 €/Jahr | erst mit nativen Apps |
| Google Play | 25 $ ≈ 22 € einmalig | erst mit nativen Apps |

**Zur Marke:** Eine Anmeldung schützt den Namen, verhindert aber keine Abmahnung, wenn es schon eine ähnliche ältere Marke gibt. Wichtiger als die Anmeldung ist vor dem Start eine Prüfung, ob "VXBES" frei ist (an `recht`). Die Anmeldung für 290 € lohnt sich erst, wenn der Name Geld bringt. Vorschlag: ab 100 verkauften Lizenzen.

## 3. Break-even (nur Geld, ohne Kais Stunden)

| Fixkosten | Verkäufe zu 15,37 € | zum Startpreis (11,42 €) |
|---|---|---|
| 160 € (Web-Start) | **11 Lizenzen** | 14 Lizenzen |
| 450 € (mit Marke) | 30 Lizenzen | 40 Lizenzen |
| 571 € (mit Marke + beiden Stores) | 38 Lizenzen | 50 Lizenzen |

Die Geldkosten sind klein. Der eigentliche Preis sind Kais Stunden.

## 4. Support-Stunden

Formel: Käufer × Anteil, der schreibt × 15 Minuten.

| Lizenzen | 10 % schreiben | 20 % schreiben | inkl. Gratis-Nutzer* |
|---|---|---|---|
| 10 | 0,25 h | 0,5 h | 1,4 h |
| 30 | 0,75 h | 1,5 h | 4 h |
| 100 | 2,5 h | 5 h | 14 h |
| 300 | 7,5 h | 15 h | 41 h |

*Annahme: Auf jeden Käufer kommen rund 20 Gratis-Nutzer, von denen 2 % schreiben. Zusammen sind das etwa 0,55 Anfragen je Käufer. Gratis-Nutzer zahlen nichts, schreiben aber trotzdem. Bei Software, die mit vielen Geräten im Heimnetz klarkommen muss, sind 15 Minuten je Anfrage eher knapp gerechnet. Die tatsächliche Quote zeigt erst der Launch.

Im Monat verteilt sich das bei 300 Lizenzen auf 1 bis 3,5 Stunden. Bei 10 bis 12 freien Stunden pro Woche ist das tragbar.

## 5. Euro je Kai-Stunde im ersten Jahr (Schätzung)

Angenommene Stunden in Jahr 1: Launch 40 h (Launch-Plan), Pflege und Geräte-Updates 4 h/Monat × 11 = 44 h, Buchhaltung 1 h/Monat = 12 h, dazu Support (Spalte "20 %"). Die ersten 30 Lizenzen sind zum Startpreis verkauft, alle weiteren zu 19,99 €. Dazu 5 % Erstattungen und 160 € Fixkosten. Nicht eingerechnet sind Einkommensteuer und die Entwicklungszeit vor dem Launch.

| Lizenzen Jahr 1 | Bei Kai nach Gebühren | nach Fixkosten | Stunden | **€ je Stunde** |
|---|---|---|---|---|
| 10 | 108 € | −52 € | 96 h | **−0,54 €** |
| 30 (Ziel Monat 1) | 324 € | 164 € | 98 h | **1,68 €** |
| 100 | 1.341 € | 1.181 € | 101 h | **11,69 €** |
| 300 | 4.246 € | 4.086 € | 111 h | **36,81 €** |

Mit Marke (+290 €): 100 Lizenzen ergeben ca. 8,80 €/h, 300 Lizenzen ca. 34 €/h.
Erst ab etwa **120 Lizenzen im Jahr** liegt der Ertrag über dem Mindestlohn (13,90 €/h ab 2026; Annahme, nicht geprüft).

Kais eigener Stundensatz für diese Rechnung ist nicht hinterlegt. Mit ihm lässt sich ablesen, ab welcher Stückzahl sich das Vorhaben für ihn lohnt.

## 6. Preisvergleich

| Modell | Bei Kai je Käufer, Jahr 1 | Käufer, die man braucht, um 100 Käufer à 19,99 € zu erreichen | Bewertung |
|---|---|---|---|
| Einmalig 19,99 € | 15,37 € | 100 | Basis |
| Einmalig 29,99 € | 23,27 € | **66** | Lohnt, wenn der höhere Preis weniger als ein Drittel der Käufer kostet. Weniger Käufer heißt auch weniger Support. |
| Abo 9,99 €/Jahr | 7,47 € | **206** | Gleichstand mit dem Einmalpreis erst nach etwa 3 Jahren, und nur, wenn rund 70 % der Kunden jedes Jahr verlängern (7,47 + 5,23 + 3,66 = 16,36 €). Widerspricht dem Versprechen "kein Abo". Der Preis liegt nahe an Paddles Grenze von 10 $, unter der Paddle Sonderpreise verlangt. |

Welcher Einmalpreis besser ist, lässt sich ohne echte Verkäufe nicht beurteilen. Vorschlag zur Messung: Startpreis 14,99 € bis zum Stichtag, danach 30 Tage 19,99 € und 30 Tage 29,99 €. Dann die eingegangenen Euro vergleichen, nicht die Zahl der Käufer. Preiserhöhungen sind unproblematisch. Eine Senkung mit Streichpreis muss `recht` vorher prüfen (§ 11 PAngV).

## 7. Native Store-Apps: jetzt oder später?

**Nicht jetzt. Erst ab 150 verkauften Web-Lizenzen (nach Erstattungen).**

- Geld: ca. 121 € im ersten Jahr, danach 99 € pro Jahr. Das holen 9 Store-Verkäufe wieder herein.
- Zeit: Zwei native Apps kosten geschätzt 80 bis 160 Stunden (Annahme). Bei 10 bis 12 Stunden pro Woche sind das 2 bis 4 Monate, in denen Kai nichts anderes macht. Dazu kommen laufende Anpassungen an neue iOS- und Android-Versionen und die Prüfungen der Stores.
- Rechnung bei 120 Stunden: Um nur auf die 11,69 €/h aus dem Web-Szenario mit 100 Lizenzen zu kommen, müssten die Apps rund 100 **zusätzliche** Store-Verkäufe bringen (120 h × 11,69 € ÷ 14,28 €). Käufer, die sonst über die Website gekauft hätten, zählen nicht mit, und Apple oder Google behalten bei ihnen 15 % ein.
- Versteckte Kosten: Für iOS-Apps braucht man eine aktuelle Xcode-Version, und die läuft auf älteren MacBooks oft nicht mehr. Unter Umständen kommt also ein neuer Mac dazu (Annahme, vorher prüfen).
- Warum 150: Ab dieser Zahl sind die Gebühren und eine halbe App-Version durch Web-Einnahmen gedeckt. Außerdem gibt es dann genug Kundenanfragen, um zu zählen, wie viele wirklich nach einer Store-App fragen. Zusätzliche Bedingung: Mindestens 20 % der Anfragen oder Erstattungsgründe nennen das Fehlen einer Store-App.

## 8. Offene Punkte, die das Ergebnis ändern

1. **Kais Stundensatz** (für Abschnitt 5): Er ist nicht hinterlegt.
2. **`steuern`:** Ist Kai Kleinunternehmer? Wie bucht er die Auszahlungen vom Merchant of Record? Braucht er eine Gewerbeanmeldung? Ändert die Kleinunternehmerregelung die Entscheidung für Stripe direkt?
3. **`recht`:** Ist der Name "VXBES" frei, bevor Geld in die Marke fließt? Wie lange muss Kai Updates liefern (§ 327f BGB)? Jedes Jahr Pflege kostet ihn Stunden.
4. **Paddle-Freigabe:** Paddle prüft neue Verkäufer vor der Freischaltung. Dauer und Ergebnis vor dem Launch-Termin klären.

## Quellen

- Paddle Preise: https://www.paddle.com/pricing · https://checkoutpage.com/blog/paddle-pricing · https://dodopayments.com/blogs/paddle-fees-explained · https://resources.rework.com/tools/billing-revenue/paddle-vs-lemon-squeezy
- Lemon Squeezy Einstellung: https://mjtsai.com/blog/2026/11/19/lemon-squeezy-shutting-down/ · https://checkoutpage.com/blog/lemon-squeezy-shutting-down · https://techstartups.com/?p=140481
- Lemon Squeezy Gebühren (nur noch historisch): https://docs.lemonsqueezy.com/help/getting-started/fees
- Stripe Managed Payments: https://support.stripe.com/questions/managed-payments-pricing?locale=en-GB · https://stripe.com/newsroom/news/stripe-tour-berlin-2026
- Stripe Karten und Tax (Drittquellen): https://meetergo.com/blog/stripe · https://sellfy.com/de/tools/stripe-gebuehrenrechner/
- DPMA: https://www.dpma.de/service/gebuehren/marken
- Apple Small Business Program: https://developer.apple.com/app-store/small-business-program/ · https://9to5mac.com/2026/08/18/apple-overhauls-app-store-fees-in-the-eu-with-new-unified-terms/
- Google Play: https://support.google.com/googleplay/android-developer/answer/112622 · https://support.google.com/googleplay/android-developer/answer/14659200
- Domain: https://www.inwx.de/en/de-domain
