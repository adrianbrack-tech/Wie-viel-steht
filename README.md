# Wie viel steht? ⚽

Live-Resultate der **Premier League, LaLiga, Bundesliga** und der **Schweizer Super League**, im Stil von SofaScore und LiveScore. Die App läuft im Browser und lässt sich auf iPhone, Android und Desktop wie eine normale App installieren (PWA).

<p align="center">
  <img src="docs/spiele.webp" width="200" alt="Spielübersicht mit Live-Spielen">
  <img src="docs/spiel.webp" width="200" alt="Spieldetails mit Verlauf">
  <img src="docs/aufstellung.webp" width="200" alt="Aufstellung auf dem Spielfeld">
  <img src="docs/tabelle.webp" width="200" alt="Tabelle der Super League im hellen Design">
</p>

## Funktionen

- **Live-Resultate**: Bei laufenden Spielen wird alle 15 Sekunden aktualisiert, mit Live-Minute, Halbzeit und roten Karten
- **Tor-Alarm**: Fällt ein Tor, erscheint eine Meldung, das Spiel blinkt kurz auf und das Handy vibriert. Auf Wunsch mit Ton und System-Benachrichtigung
- **Spieldetails**: Verlauf (Tore mit Assist, Karten, Wechsel, VAR), Statistiken (Ballbesitz, xG, Schüsse …), Aufstellung auf dem Spielfeld mit Noten, Ersatzbank, verletzte und gesperrte Spieler
- **Tabellen**: Gesamt, Heim und Auswärts, Live-Tabelle, Form der letzten 5 Spiele, farbige Europacup- und Abstiegsplätze
- **Spielplan und Resultate** jeder Liga
- **Favoriten**: Lieblingsteams markieren. Ihre Spiele stehen zuoberst, mit nächsten Spielen und letzten Resultaten
- **Datumsleiste und Kalender** für vergangene und kommende Spieltage, dazu Filter nach Live oder Liga
- **Hell- und Dunkelmodus** (folgt standardmässig dem System)
- **Offline**: Die zuletzt geladenen Daten bleiben ohne Netz sichtbar
- **Weitere Ligen**: Serie A und Ligue 1 lassen sich in den Einstellungen dazuschalten

## Online stellen (kostenlos, ca. 2 Minuten)

Die App braucht einen kleinen Server-Teil, der die Live-Daten abruft. Darum wird sie auf **Vercel** gehostet (Gratis-Plan reicht):

1. Auf [vercel.com](https://vercel.com) mit dem GitHub-Konto anmelden.
2. **Add New… → Project** wählen und das Repository `Wie-viel-steht` importieren.
3. Alle Einstellungen so lassen (Vercel erkennt alles automatisch) und **Deploy** klicken.
4. Fertig: Vercel zeigt die Adresse an, z. B. `https://wie-viel-steht.vercel.app`.

Jeder neue Push auf GitHub wird automatisch veröffentlicht.

### Auf dem Handy installieren

- **iPhone (Safari):** Adresse öffnen → Teilen-Symbol → **Zum Home-Bildschirm**
- **Android (Chrome):** Adresse öffnen → Menü ⋮ → **App installieren**
- **Desktop (Chrome/Edge):** Installations-Symbol in der Adressleiste

## Entwicklung

Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
npm run dev        # http://localhost:5173 (inkl. API)
npm run check      # Typprüfung, Linter und Tests
npm run build      # Produktions-Build
npm run preview    # Produktions-Build lokal testen
```

### Aufbau

```
api/           Vercel Functions: /api/matches, /api/match, /api/league
server/        Datenabruf, Caching und Umwandlung (unabhängig vom Hosting)
  livescore/   Anbindung an die Datenquelle und Normalisierung
shared/        Gemeinsame Typen und Liga-Konfiguration (Server + App)
src/           React-App
  components/  UI-Bausteine (Spielzeile, Tabelle, Spielfeld …)
  pages/       Seiten: Spiele, Live, Spiel, Liga, Tabellen, Favoriten
  lib/         API-Client, Abfragen, Einstellungen, Favoriten, Datum
tests/         Echte API-Antworten als Testdaten
```

**Technik:** React 19 mit React Compiler, TypeScript 7, Vite 8, Tailwind CSS 4, TanStack Query 5, React Router 8 und vite-plugin-pwa (Workbox). Geprüft wird mit Vitest und oxlint.

Die App spricht nur mit der eigenen API (`/api/*`). Diese ruft die Daten serverseitig ab, wandelt sie in ein eigenes, sauberes Datenmodell um (`shared/types.ts`) und speichert sie kurz zwischen (Server-Cache und CDN-Cache von 10 Sekunden). So bleibt die Datenquelle austauschbar, und auch viele gleichzeitige Nutzer erzeugen kaum Last.

### Ligen anpassen

Alle Ligen sind in [`shared/leagues.ts`](shared/leagues.ts) definiert: Name, Logo, Tabellenzonen (Champions League, Abstieg …) und die Kennung bei der Datenquelle. Eine weitere Liga braucht nur einen neuen Eintrag.

## Datenquelle und Hinweise

- Die Live-Daten stammen aus dem öffentlich erreichbaren (inoffiziellen) Daten-Feed von **LiveScore**, Liga-Logos von ESPN. Das Projekt ist für den **privaten Gebrauch** gedacht. Alle Angaben ohne Gewähr.
- Der Tor-Alarm funktioniert, solange die App offen ist (auch im Hintergrund-Tab am Desktop). Push-Meldungen bei geschlossener App bräuchten einen eigenen Push-Server.
- Nach der Qualifikationsrunde der Super League werden Meister- und Abstiegsrunde als eigene Tabellen angezeigt, sofern die Datenquelle sie wie in der Vorsaison benennt. Andernfalls lassen sich die Kennungen in `shared/leagues.ts` ergänzen.
