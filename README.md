# Das Banditen-Problem – Exploration vs. Exploitation

Interaktive Lernseite zum **Multi-Armed-Bandit-Problem** für den Informatikunterricht in der Oberstufe (Unterrichtsreihe „Bestärkendes Lernen“). Live unter **https://bandit.tinfo.space** – ein Angebot von [tinfo.space](https://tinfo.space/).

## Worum geht es?

Vier Spielautomaten („einarmige Banditen“) zahlen mit geheimen Gewinnchancen eine Münze aus. Mit 50 Zügen sollen möglichst viele Münzen gewonnen werden. Dabei entsteht das Grunddilemma des bestärkenden Lernens:

- **Exploration** – wenig bekannte Automaten testen, um Informationen zu sammeln,
- **Exploitation** – den bisher besten Automaten ausnutzen.

## Aufbau der Seite

1. **Problem & Modell** – Agent, Umgebung, Belohnung; Exploration vs. Exploitation
2. **Selbst spielen** – vier gezeichnete Automaten (Hebel ziehen, klicken oder Tasten 1–4), Schätzwerte q̂ = g/n, Auflösung mit wahren Chancen, Regret und erwartetem Regret
3. **Mathematik** – Erwartungswert, Schätzwert, inkrementelles Update mit Herleitung, Regret, Rechenbeispiel mit den eigenen Zahlen (Formeln mit KaTeX); jede Formel ist per Hover, Tastatur (Tab) oder Antippen erklärbar – eine Karte zeigt die Bedeutung aller Symbole (`src/formelhilfe.js`)
4. **Strategien** – Zufällig, Greedy, ε-Greedy und (Vertiefung) UCB1 spielen live dieselben Automaten; jede Entscheidung wird als Exploration oder Exploitation erklärt
5. **Simulation** – 200 Läufe × 1.000 Züge in Millisekunden; Diagramm für Ø kumulierten Regret, Ø Gewinn pro Zug und Anteil bester Automat; ε-Vergleich, Drift und feste Schrittweite α
6. **Alltag** – Restaurantwahl, Empfehlungs-Feed, klinische Studien, A/B-Tests
7. **Merke** und **Arbeitsblatt** (PDF mit Musterlösung)

Leitfragen in jedem Abschnitt strukturieren die Arbeit. Eine Runde dauert etwa fünf Minuten.

## Didaktische Hinweise

- **Einstieg:** Alle spielen eine Runde und notieren ihre Strategie. Die Auflösung zeigt Regret und den erwarteten Regret Σ nₐ·Δₐ – Glück und gute Entscheidungen werden getrennt.
- **Erarbeitung:** Rechenbeispiel mit den eigenen Zahlen, danach Bots beobachten (Entscheidungsverlauf farbig: Start, Exploration, Exploitation).
- **Vertiefung:** In der Simulation zeigt sich, dass reine Gier (Greedy) oft hängen bleibt, ε-Greedy und UCB1 den Regret deutlich senken und das beste ε von der Anzahl der Züge abhängt.
- **Arbeitsblatt:** `public/arbeitsblatt/AB_Multi-Armed-Bandit.pdf` (2 Seiten) und `…_Musterloesung.pdf`. Die HTML-Quelle liegt in `arbeitsblatt/`.

## Entwicklung

```bash
npm install
npm run dev       # Entwicklungsserver
npm test          # Tests der Bandit-Logik und der Formelhilfe (ohne Abhängigkeiten)
npm run build     # statische Seite nach dist/
npm run preview   # gebaute Seite lokal ansehen
```

Technik: Vite, Vanilla JavaScript (ES-Module), eigenes CSS, KaTeX (lokal gebündelt). Alle Grafiken sind selbst gezeichnete Inline-SVGs. Keine externen Schriften, keine CDNs, kein Tracking.

| Datei | Inhalt |
|---|---|
| `src/bandit.js` | reine Logik: Zufallsgenerator, Strategien, Regret, Simulation |
| `src/machine.js` | SVG-Spielautomat mit Hebel, Walzen und Münz-Animation |
| `src/chart.js` | eigenes Liniendiagramm mit Legende und Fadenkreuz |
| `src/main.js` | Spiel, Bot-Arena, Simulation, Formeln |
| `test/bandit.test.mjs` | Tests: inkrementeller Mittelwert, Strategievergleich, Regret von Zufall |

## Veröffentlichung (GitHub Pages)

Der Workflow `.github/workflows/deploy.yml` baut und veröffentlicht die Seite bei jedem Push auf `main`.

1. Im Repository unter **Settings → Pages → Source** „**GitHub Actions**“ auswählen.
2. Beim DNS-Anbieter von tinfo.space einen **CNAME**-Eintrag anlegen: `bandit` → `hanstydecks.github.io`.
3. Die Datei `public/CNAME` (Inhalt `bandit.tinfo.space`) landet automatisch im Build. Nach der DNS-Umstellung unter Settings → Pages „Enforce HTTPS“ aktivieren.

## Rechtliches

Impressum und Datenschutz: https://tinfo.space/about/impressum · https://tinfo.space/about/privacy · Kontakt: https://contact.tinfo.space/
