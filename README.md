# Wie viel steht? ⚽

Live-Resultate der **Premier League, LaLiga, Bundesliga**, der **Schweizer Super League** und der **Liga Portugal**, im Stil von SofaScore und LiveScore. Die App läuft im Browser und lässt sich auf iPhone, Android und Desktop wie eine normale App installieren (PWA).

<p align="center">
  <img src="docs/spiele.webp" width="200" alt="Spielübersicht mit Live-Spielen">
  <img src="docs/spiel.webp" width="200" alt="Spieldetails mit Verlauf">
  <img src="docs/aufstellung.webp" width="200" alt="Aufstellung auf dem Spielfeld">
  <img src="docs/tabelle.webp" width="200" alt="Tabelle der Super League im hellen Design">
</p>

## Funktionen

- **Live-Resultate**: Bei laufenden Spielen wird alle 15 Sekunden aktualisiert, mit Live-Minute, Halbzeit und roten Karten
- **Tor-Alarm**: Fällt ein Tor, erscheint eine Meldung, das Spiel blinkt kurz auf und das Handy vibriert. Auf Wunsch mit Ton
- **Push-Mitteilungen**: Tore (mit Torschütze), Rote Karten, Anpfiff, Halbzeit und Schlusspfiff kommen aufs Handy, auch wenn die App geschlossen ist. Wählbar für alle Spiele der aktiven Ligen oder nur für die Favoriten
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

### Push-Mitteilungen einrichten (einmalig, ca. 5 Minuten)

Für Mitteilungen bei geschlossener App braucht der Server zwei Dinge: einen kleinen Speicher für die angemeldeten Geräte und einen Zeitplan, der jede Minute nach neuen Toren schaut. Beides ist gratis.

1. **Speicher verbinden:** In Vercel das Projekt öffnen → Tab **Storage** → **Create Database** → **Upstash for Redis** (Plan *Free*) → erstellen und mit dem Projekt verbinden. Vercel setzt die Zugangsdaten (`KV_REST_API_URL`, `KV_REST_API_TOKEN`) automatisch.
2. **Neu veröffentlichen:** Tab **Deployments** → beim obersten Eintrag ⋯ → **Redeploy**. Neue Zugangsdaten gelten erst ab dem nächsten Deployment.
3. **Minütlichen Tor-Check einrichten:** Gratis-Konto bei [cron-job.org](https://cron-job.org) erstellen → **Create cronjob** → URL `https://wie-viel-steht.vercel.app/api/push/check` → Ausführung **jede Minute** → speichern.
4. In der App: **Einstellungen → Push-Mitteilungen** einschalten und **Testmitteilung senden**. Auf dem iPhone geht das nur in der installierten App (Home-Bildschirm, ab iOS 16.4).

Optional, empfohlen: In Vercel unter **Settings → Environment Variables** eine Variable `CRON_SECRET` mit einem beliebigen langen Passwort anlegen und neu veröffentlichen. Bei cron-job.org dann unter *Advanced → Headers* `Authorization` mit dem Wert `Bearer <dein Passwort>` eintragen. Dann kann nur noch dein Zeitplan den Tor-Check auslösen.

Gut zu wissen:

- Die Schlüssel für Web Push (VAPID) erzeugt der Server beim ersten Aufruf selbst und legt sie im Speicher ab. Wer eigene Schlüssel verwenden will, setzt `VAPID_PUBLIC_KEY` und `VAPID_PRIVATE_KEY` (Erzeugen mit `npx web-push generate-vapid-keys`).
- Läuft gerade kein Spiel, greift der Tor-Check kaum auf den Speicher zu. Der Gratis-Plan von Upstash reicht deshalb locker.
- Mit **Vercel Pro** geht es auch ohne cron-job.org: in `vercel.json` `"crons": [{ "path": "/api/push/check", "schedule": "* * * * *" }]` ergänzen. Im Gratis-Plan erlaubt Vercel nur tägliche Zeitpläne.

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
api/           Vercel Functions: /api/matches, /api/match, /api/league, /api/push/*
server/        Datenabruf, Caching und Umwandlung (unabhängig vom Hosting)
  livescore/   Anbindung an die Datenquelle und Normalisierung
  push/        Web Push: Geräte-Abos, Tor-Erkennung, Texte, Versand
shared/        Gemeinsame Typen und Liga-Konfiguration (Server + App)
src/           React-App
  sw.ts        Service Worker: Offline-Cache und Push-Mitteilungen
  components/  UI-Bausteine (Spielzeile, Tabelle, Spielfeld …)
  pages/       Seiten: Spiele, Live, Spiel, Liga, Tabellen, Favoriten
  lib/         API-Client, Abfragen, Einstellungen, Favoriten, Datum
tests/         Echte API-Antworten als Testdaten
```

**Technik:** React 19 mit React Compiler, TypeScript 7, Vite 8, Tailwind CSS 4, TanStack Query 5, React Router 8, vite-plugin-pwa (Workbox) und Web Push (VAPID, `web-push`) mit Upstash Redis. Geprüft wird mit Vitest und oxlint.

Die App spricht nur mit der eigenen API (`/api/*`). Diese ruft die Daten serverseitig ab, wandelt sie in ein eigenes, sauberes Datenmodell um (`shared/types.ts`) und speichert sie kurz zwischen (Server-Cache und CDN-Cache von 10 Sekunden). So bleibt die Datenquelle austauschbar, und auch viele gleichzeitige Nutzer erzeugen kaum Last.

### Ligen anpassen

Alle Ligen sind in [`shared/leagues.ts`](shared/leagues.ts) definiert: Name, Logo, Tabellenzonen (Champions League, Abstieg …) und die Kennung bei der Datenquelle. Eine weitere Liga braucht nur einen neuen Eintrag.

## Datenquelle und Hinweise

- Die Live-Daten stammen aus dem öffentlich erreichbaren (inoffiziellen) Daten-Feed von **LiveScore**, Liga-Logos von ESPN. Das Projekt ist für den **privaten Gebrauch** gedacht. Alle Angaben ohne Gewähr.
- Push-Mitteilungen kommen je nach Zeitplan und Datenquelle etwa 10 bis 60 Sekunden nach dem Ereignis. Der Torschütze steht dabei, sobald die Datenquelle ihn kennt.
- Nach der Qualifikationsrunde der Super League werden Meister- und Abstiegsrunde als eigene Tabellen angezeigt, sofern die Datenquelle sie wie in der Vorsaison benennt. Andernfalls lassen sich die Kennungen in `shared/leagues.ts` ergänzen.
