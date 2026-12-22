# Romme Rechner

Ein mobiloptimierter Punkte-Rechner für Romme-Abende. Gebaut mit SvelteKit +
TypeScript, Daten werden ausschließlich lokal in einer SQLite-Datei
gespeichert. Läuft als Docker-Container, z. B. auf einem Unraid-Server, und
wird vom Smartphone-Browser aus bedient (als PWA auf den Homescreen
installierbar, inkl. Service Worker für schnellen Wiedereinstieg nach
gesperrtem Bildschirm).

## Funktionen

- Neues Spiel mit 2–6 Spielern; die Auswahlreihenfolge legt fest, wer wann gibt
- Schnelle Rundeneingabe mit Vorschau auf den neuen Stand
- Runden korrigieren, letzte Runde löschen, Spiel verwerfen oder nach dem Ende
  fortsetzen, Revanche mit denselben Spielern
- Mehrere Handys gleichzeitig: Der Stand aktualisiert sich von selbst, eine
  Runde kann nicht doppelt eingetragen werden
- Punkteverlauf, Ergebnis-Seite, Verlauf und Statistik; bei Gleichstand teilen
  sich die Spieler den Platz (und den Sieg)
- Kasse: optional Cent pro Punkt, mit Zahlungsstatus je Spiel und Spieler
- Backup herunterladen und Daten importieren (Einstellungen)

## Tech-Stack

- SvelteKit (TypeScript), Node-Adapter
- Drizzle ORM + SQLite (`better-sqlite3`), Datei unter `/data/romme.db` im
  Container
- Kein Login — die App ist für den Betrieb im eigenen Heimnetz gedacht

## Lokale Entwicklung

Voraussetzung: Node.js 22+.

```bash
npm install
npm run dev
```

Die App ist danach unter `http://localhost:5173` erreichbar. Beim ersten
Start wird automatisch eine SQLite-Datenbank unter `data/local.db` angelegt
(Migrationen laufen automatisch beim Serverstart).

Tests: `npm test`, Typprüfung: `npm run check`, Stil: `npm run lint`.

Schema ändern: `src/lib/server/db/schema.ts` anpassen, dann
`npm run db:generate`, um eine neue Migration unter `drizzle/` zu erzeugen.

## Mit Docker bauen & starten

```bash
docker compose up -d --build
```

Die App läuft dann auf Port 1235. Die SQLite-Datenbank liegt im Host-Ordner
`./data` und übersteht Neustarts und Updates.

Formulare werden nur von der Adresse angenommen, über die die App aufgerufen
wird. Eine `ORIGIN`-Variable ist nur noch nötig, wenn ein Reverse-Proxy den
`Host`-Header verändert; dann muss sie der öffentlichen URL entsprechen.

## Unraid

Bei jeder Änderung auf `main` testet GitHub die App und veröffentlicht sie als
Image `ghcr.io/doxmen966/romme-calculator:latest`.

**Installieren:** Vorlage im Unraid-Terminal laden, dann im Docker-Tab unter
„Add Container“ die Vorlage `romme-calculator` auswählen, den Datenordner
prüfen und auf „Apply“ klicken:

```bash
wget -O /boot/config/plugins/dockerMan/templates-user/my-romme-calculator.xml \
  https://raw.githubusercontent.com/Doxmen966/romme-calculator/main/unraid/romme-calculator.xml
```

**Aktualisieren:** Im Docker-Tab auf „Check for Updates“ und dann auf „apply
update“ klicken. Ändert eine neue Version den Aufbau der Datenbank, legt die
App vorher eine Sicherung `romme.backup-vor-….db` im Datenordner an.

**Zurück zu einer älteren Version:** Im Container unter „Repository“ statt
`latest` die Commit-ID der gewünschten Version als Tag eintragen.

`scripts/unraid-deploy.sh` baut die App stattdessen direkt auf dem Server aus
dem Quellcode, mit Datensicherung und Rückkehr zur alten Version bei Fehlern.

## Umstieg von der Blazor-Version

Die frühere .NET-Version nutzte dieselbe Datei `/data/romme.db`. Sie wird beim
ersten Start automatisch umgewandelt, das Original bleibt als
`romme.blazor-backup.db` daneben liegen. Alternativ lässt sich eine alte
`romme.db` unter „Einstellungen → Daten importieren“ hinzufügen.

## Daten & Backup

Alle Daten liegen in `romme.db` im gemounteten `/data`-Ordner. Am einfachsten
sicherst du sie über „Einstellungen → Backup herunterladen“, das geht auch im
laufenden Betrieb. Beim Kopieren des Ordners die App vorher stoppen.

## Projektstruktur

```
src/
  lib/server/         Geschäftslogik (Spieler, Spiele, Statistiken,
                       Zahlungen, Einstellungen) + Drizzle-Schema/DB-Client
  lib/components/      Wiederverwendbare Komponenten (Bottom-Nav, Charts)
  routes/              Seiten (players, games/new, games/[id],
                       games/[id]/results, history, statistics, payments,
                       settings)
  service-worker.ts    PWA-Caching für schnellen Wiedereinstieg
tests/                 Tests für Punktelogik und Datenübernahme
scripts/               Deployment ohne GitHub, lokaler Produktionstest
unraid/                Vorlage für den Unraid-Docker-Tab
.github/workflows/     Tests und Bau des Docker-Images
drizzle/               SQL-Migrationen
```
