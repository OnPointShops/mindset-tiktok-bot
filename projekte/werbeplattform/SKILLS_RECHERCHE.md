# Skills-Recherche für Flächenwerk

Stand: 7. Dezember 2026. Ziel: öffentlich verfügbare Claude-Code-Skills finden, die
Marketing, Vertrieb, lokales SEO, Conversion, Texte, Landingpages, Frontend-Qualität,
Barrierefreiheit und Analytics für Flächenwerk besser machen, ohne fremden Code mit
Kais Daten laufen zu lassen.

## So wurde geprüft

- Sterne, letzte Aktivität und Lizenz über die GitHub-Suche abgefragt (Stand heute).
- Jedes Repo der Tabelle wurde flach geklont (nur in einen Wegwerf-Ordner, nichts
  installiert, nichts ausgeführt) und durchsucht: Anzahl `SKILL.md`, Python-, Shell-,
  JS-Dateien, `hooks.json`, `.mcp.json`, `curl | bash`, `npx`, `pip install`,
  verlangte API-Keys.
- "Code" in der Tabelle heißt: Das Repo enthält ausführbare Teile. Entscheidend ist,
  ob der **einzelne empfohlene Skill** sie braucht. Das steht in der Empfehlung.
- Nicht geprüft: Inhalt jeder einzelnen Skript-Datei Zeile für Zeile, Verhalten zur
  Laufzeit. Alles mit "Code: ja" vor einer Nutzung einzeln lesen.

Risiko-Stufen: **gering** = nur Text (Markdown), **mittel** = Skripte laufen lokal,
**hoch** = lädt Pakete/Binaries nach, startet MCP-Server oder sendet Daten an Dritte.

## Kandidaten

| # | Repo | Was drin ist | Lizenz | Sterne / letzte Aktivität | Code, Hooks, Netz? | Nutzen | Risiko (Repo / gewählte Skills) |
|---|---|---|---|---|---|---|---|
| 1 | [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | 53 Marketing-Skills: copywriting, copy-editing, cro, offers, marketing-psychology, seo-audit, schema, ai-seo, site-architecture, cold-email, prospecting, analytics, conversion-tracking, pricing, lead-magnets u. a. | MIT | 64.8k / 06.12.2026 | ja: `tools/clis/` (69 JS-Clients für Ahrefs, Apollo, Brevo usw. mit API-Keys), Tracking-Snippets in conversion-tracking. Die meisten Skills selbst sind reiner Text + `references/` | hoch | Repo mittel / Text-Skills gering |
| 2 | [addyosmani/web-quality-skills](https://github.com/addyosmani/web-quality-skills) | 6 Skills: accessibility, seo, performance, core-web-vitals, best-practices, web-quality-audit (Lighthouse-Logik) | MIT | 3.2k / 24.08.2026 | kaum: ein Shell-Skript `analyze.sh` (nur lesend, grep über HTML, braucht `jq`). Kein Netz, keine Hooks | hoch | gering (Skript mittel, optional) |
| 3 | [anthropics/knowledge-work-plugins](https://github.com/anthropics/knowledge-work-plugins) | Plugins `marketing` (8 Skills), `sales` (37), `small-business` (49, u. a. review-reputation, proposal-builder, outreach-composer, seo-ai-visibility, lead-finder), `design` (accessibility-review, ux-copy, design-critique) | Apache-2.0 | 37.7k / 05.12.2026 | Skills sind Text. Jedes Plugin bringt aber eine `.mcp.json` mit vielen Fremd-Servern (HubSpot, Ahrefs, Similarweb, Apollo, ZoomInfo, Canva ...) | hoch | Plugin hoch (MCP) / einzelne Skills gering |
| 4 | [AgriciDaniel/claude-seo](https://github.com/AgriciDaniel/claude-seo) | 29 SEO-Sub-Skills + Agenten: seo-local, seo-maps, seo-schema, seo-page, seo-geo, seo-technical, seo-content ... | MIT | 35.0k / 01.12.2026 | ja, viel: 312 Code-Dateien, PreToolUse-Hooks (Node startet Python), `npx --yes` für Ahrefs-/DataForSEO-/Nanobanana-MCP, rund 10 API-Keys | hoch (lokales SEO) | Plugin hoch / `seo-local` allein gering |
| 5 | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | web-design-guidelines (UI-/A11y-Regeln, gebündelt), writing-guidelines, react-best-practices, deploy-to-vercel, vercel-cli-with-tokens | keine LICENSE-Datei im Repo gefunden (unklar) | 35.6k / 20.11.2026 | ja (Deploy-Skripte, Token-CLI). web-design-guidelines: Text, holt Regeln ausdrücklich nicht aus dem Netz | mittel | Repo mittel / web-design-guidelines gering, aber Lizenz unklar |
| 6 | [kostja94/marketing-skills](https://github.com/kostja94/marketing-skills) | 177 Skills: SEO (local, schema, entity-seo, programmatic-seo), 40+ Seitentypen (landing-page, pricing, homepage), Social, Influencer | MIT | 1.2k / 06.11.2026 | nein: 0 Code-Dateien, keine Hooks | mittel (oft kurz: landing-page 17 Zeilen, local 73) | gering |
| 7 | [wshobson/agents](https://github.com/wshobson/agents) | 185 Skills/Plugins, u. a. `accessibility-compliance` (wcag-audit-patterns, screen-reader-testing), `seo-content-creation`, `seo-technical-optimization`, `content-marketing` | MIT | 43.3k / 07.12.2026 | Repo ja (130 Code-Dateien); die genannten Plugins sind reine Markdown-Agenten/Skills | mittel | Repo mittel / genannte Plugins gering |
| 8 | [alirezarezvani/claude-skills](https://github.com/alirezarezvani/claude-skills) | 410+ Skills, Ordner `marketing-skill` (page-cro, form-cro, local-seo-manager, schema-markup, copywriting ...) | MIT | 31.0k / 05.12.2026 | ja: 963 Code-Dateien, Hooks mit `skill_router.py`, `.mcp.json` (tessl), local-seo-manager ruft `nap_checker.py` auf | mittel | mittel bis hoch |
| 9 | [zubair-trabzada/geo-seo-claude](https://github.com/zubair-trabzada/geo-seo-claude) | 16 GEO-Skills (Sichtbarkeit in KI-Antworten): geo-citability, geo-llmstxt, geo-schema, geo-prospect, geo-proposal | MIT | 12.2k / 07.12.2026 | ja: Installation per `curl ... \| bash`, `pip install`, Python-Fetcher, Web-App | gering bis mittel | hoch |
| 10 | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | ui-ux-pro-max, design-system, brand, banner-design, ui-styling, slides | MIT | 160k / 07.12.2026 | ja: Python-Suchskripte; Logo-/Bild-Skripte erwarten Gemini- und weitere Bild-API-Keys | gering (Design ist durch impeccable abgedeckt) | mittel bis hoch |
| 11 | [anthropics/skills](https://github.com/anthropics/skills) | frontend-design, brand-guidelines, webapp-testing, theme-factory, skill-creator, docx/pdf/pptx/xlsx | pro Skill: Apache-2.0 (z. B. frontend-design); Dokument-Skills mit eigener, eingeschränkter Lizenz | 205k / 04.12.2026 | teils (webapp-testing nutzt Playwright, Dokument-Skills Python) | gering (frontend-design ist hier schon als Plugin aktiv) | gering |
| 12 | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Offizielles Plugin-Verzeichnis: frontend-design, code-review, security-guidance, skill-creator; `external_plugins` von Dritten | Apache-2.0 | 49.3k / 07.12.2026 | Anthropic-Plugins teils mit Code; external_plugins mit MCP (Firebase, Discord ...) | gering für Marketing | gering (eigene) / mittel (extern) |
| 13 | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Design-Vokabular: audit, critique, polish, bolder, animate ... (bereits vorhanden) | Apache-2.0 | 123k / 07.12.2026 | ja: 486 Code-Dateien (Builds für viele Editoren, Prüfskripte) | hoch, schon im Einsatz | mittel (schon geprüft) |
| 14 | [emilkowalski/skills](https://github.com/emilkowalski/skills) | 21 Skills zu Animation und UI-Feinschliff (fix-layout-shift, animation-performance, review-animations ...) (bereits vorhanden) | MIT | 63.4k / 02.12.2026 | nein: 0 Code-Dateien | mittel | gering |
| 15 | [ComposioHQ/awesome-claude-skills](https://github.com/ComposioHQ/awesome-claude-skills), [travisvn/awesome-claude-skills](https://github.com/travisvn/awesome-claude-skills), [VoltAgent/awesome-agent-skills](https://github.com/VoltAgent/awesome-agent-skills) | Linklisten (81k / 16k / 37.9k Sterne) | teils ohne Lizenz | 18.09. / 28.04. / 29.11.2026 | nur Listen. Composio verlinkt stark auf eigene Konnektoren, die Daten über Composio leiten | nur zum Finden | nicht installieren |

Nicht aufgenommen: Treffer der GitHub-Suche mit 0 bis 11 Sternen (z. B.
`*/claude-skills-marketing`-Kopien). Viele sind Abschriften von Repo 1 ohne
Herkunftsangabe; Herkunft und Pflege sind nicht prüfbar.

## Empfehlung: Top 5

Grundregel: **einzelne Skill-Ordner kopieren**, nicht Plugins oder Marketplaces
installieren. Ein Plugin bringt Hooks und MCP-Server mit, die bei jedem Werkzeugaufruf
laufen. Beim Kopieren den Commit festhalten (unten angegeben), damit spätere
Änderungen am fremden Repo nicht ungesehen nachkommen. Lizenzdatei mitkopieren.

### 1. coreyhaines31/marketingskills (Commit `b985a4d73074`)
Das stärkste Marketing-Paket, reiner Text mit guten Vorlagen und einer Prüfliste gegen
KI-typische Formulierungen. Passt auf Flächenwerks Kernfragen: Was bieten wir an, wie
schreiben wir es, warum klickt niemand auf "Anfragen".
- **copywriting**, **copy-editing**: Texte der Landingpage und der Angebotsseiten.
- **cro**: Conversion der Anfrage- und Buchungswege.
- **offers**: Pakete und Preisanker für Werbeflächen.
- **cold-email** (optional **prospecting**): Akquise lokaler Firmen. Ergebnis ist ein
  Entwurf; Versand nur nach Kais Ja und nach Gegenprüfung durch `recht` (UWG § 7:
  unaufgeforderte Werbe-E-Mails an Firmen brauchen in der Regel eine Einwilligung).
- Nicht übernehmen: `tools/`, `conversion-tracking` (Snippets für Fremd-Tracker),
  Skills, die auf die CLI-Clients verweisen.
- Hinweis: Die Skills lesen gern `.agents/product-marketing.md`. Eine solche Datei für
  Flächenwerk (ohne Persönliches) spart Rückfragen.

### 2. addyosmani/web-quality-skills (Commit `afa8da942115`)
Für eine einzelne HTML-Datei genau richtig: prüft Barrierefreiheit, technisches SEO,
Ladezeit und Core Web Vitals nach Lighthouse-Maßstab, ohne Netz.
- **accessibility**, **seo**, **performance**, **core-web-vitals**.
- **web-quality-audit** nur mit Blick auf `analyze.sh` (liest nur, braucht `jq`) oder
  ohne das Skript nutzen.
- Barrierefreiheit ist auch rechtlich relevant (BFSG seit 28.06.2025, gilt für
  bestimmte Online-Dienste gegenüber Verbrauchern). Ob Flächenwerk darunter fällt,
  klärt `recht`.

### 3. AgriciDaniel/claude-seo, nur `seo-local` (Commit `b209a0976b2b`)
Der gründlichste Skill zu lokalem SEO (Google-Unternehmensprofil, NAP, Zitationen,
LocalBusiness-Schema, Bewertungen). Der Skill selbst ruft keine Skripte auf.
- Kopieren: `skills/seo-local/` plus die vier Referenzen aus `skills/seo/references/`
  (`local-seo-signals.md`, `local-search-behavior.md`, `local-schema-types.md`,
  `local-schema-multilocation.md`) und die Pfade `${CLAUDE_PLUGIN_ROOT}/...` im
  SKILL.md auf die neue Lage anpassen.
- **Auf keinen Fall** das Plugin installieren (Hooks, `npx --yes`, API-Keys).

### 4. anthropics/knowledge-work-plugins, einzelne Skills (Commit `93a4bd1e3f6d`)
Von Anthropic gepflegt, für kleine Firmen geschrieben, sauber gegen Prompt-Injection
aus fremden Inhalten abgesichert (`small-business/shared/untrusted-content.md`).
- **small-business/review-reputation**: Bewertungen der Kunden auswerten und
  beantworten.
- **small-business/proposal-builder**: Angebote für Werbekunden aus Gesprächsnotizen.
- **small-business/outreach-composer**: Akquise-Texte im Ton des Inhabers.
- **design/accessibility-review** und **design/ux-copy**: zweiter Blick auf die Seite.
- Ohne die `.mcp.json` übernehmen. Die Skills arbeiten dann ohne Konnektoren weiter
  (sie fragen "wenn verbunden ..."). Die Ordner `shared/` mitkopieren, auf die sie
  verweisen.

### 5. wshobson/agents, Plugin `accessibility-compliance` (Commit `e66c24f24d47`)
Ergänzt Platz 2 um konkrete WCAG-Prüfmuster und Screenreader-Tests (VoiceOver, NVDA,
TalkBack). Reiner Text.
- **wcag-audit-patterns**, **screen-reader-testing**.

Ersatzkandidat, falls Platz 3 zu aufwendig ist: **kostja94/marketing-skills**
`seo/local` und `pages/marketing/landing-page` (reiner Text, aber dünner).

## Was man meiden sollte

| Was | Warum |
|---|---|
| Plugins/Marketplaces als Ganzes installieren (claude-seo, alirezarezvani, knowledge-work mit `.mcp.json`) | Hooks laufen bei jedem Werkzeugaufruf; MCP-Server verbinden sich mit Fremddiensten. Das ist fremder Code mit Zugriff auf Kais Repo |
| `curl ... \| bash`-Installer (geo-seo-claude) | Führt ungesehen aus, was gerade auf dem Server liegt |
| Skills mit `npx --yes` oder `pip install` zur Laufzeit (claude-seo: Ahrefs-, DataForSEO-, Nanobanana-MCP) | Lädt Pakete nach, die nie geprüft wurden; Versionswechsel unbemerkt |
| Skills, die API-Keys verlangen (marketingskills `tools/clis`, claude-seo, ui-ux-pro-max Logo/Bild, alirezarezvani) | Kosten, Schlüssel im Umfeld des Repos, Daten der Kundenseiten gehen an Dritte |
| Lead-/Kontakt-Anreicherung (knowledge-work `lead-finder`, `sales` mit Apollo/ZoomInfo/Clay) | Personenbezogene Daten an US-Dienste; DSGVO-Fragen, die `recht` vorher klären muss |
| Tracking-Snippets (marketingskills `conversion-tracking`) | Setzt Fremd-Tracker auf die Seite: Cookie-Banner und Einwilligung nötig (TTDSG/DSGVO) |
| vercel-labs/agent-skills | Keine LICENSE-Datei im Repo gefunden; Nutzungsrechte unklar, bis geklärt |
| anthropics/skills Dokument-Skills (docx, pdf, pptx, xlsx) kopieren | Eigene, eingeschränkte Lizenz, nicht Apache-2.0 |
| Kopien mit wenigen Sternen und ohne Herkunft | Oft umgeschriebene Abschriften; eingefügte Anweisungen sind nicht auszuschließen |
| Awesome-Listen als Installationsquelle | Nur Wegweiser; jeder Eintrag muss einzeln geprüft werden |

## Offene Punkte

- Lizenz von `vercel-labs/agent-skills` nicht ermittelbar (nur Abschnitt im README).
- Die Skripte in `addyosmani/.../analyze.sh` nur bis Zeile 40 gelesen; vor Nutzung ganz
  lesen.
- Alle empfohlenen Skills sind englisch. Für deutsche Texte müssen Ton und Rechtslage
  (Impressum, UWG, DSGVO) über die eigenen Agenten (`recht`) kommen.
