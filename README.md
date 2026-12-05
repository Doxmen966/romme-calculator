# Romme Rechner

Ein mobiloptimierter Punkte-Rechner für Romme-Abende. Gebaut mit SvelteKit +
TypeScript, Daten werden ausschließlich lokal in einer SQLite-Datei
gespeichert. Läuft als Docker-Container, z. B. auf einem Unraid-Server, und
wird vom Smartphone-Browser aus bedient (als PWA auf den Homescreen
installierbar, inkl. Service Worker für schnellen Wiedereinstieg nach
gesperrtem Bildschirm).

## Funktionen

- Spielerverwaltung (anlegen, umbenennen, entfernen)
- Neues Spiel mit 2–6 Spielern starten; die Auswahlreihenfolge legt fest, wer
  zuerst gibt und in welcher Reihenfolge das Geben rotiert
- Rundenweise Punkteeingabe mit laufender Summe pro Spieler, inkl.
  nachträglicher Korrektur einzelner Runden
- Geber-Spalte direkt in der Punktetabelle, inkl. Markierung nach jedem
  vollen Geber-Durchlauf und Vorschau auf die nächste Runde
- Punkteverlauf-Chart während des Spiels, Achtel-Verlauf-Chart pro Spieler
  in der Statistik
- Eigene Ergebnis-Seite nach Spielende mit Rangliste und Spielstatistiken
- Optionales Geld-Tracking (Cent pro Punkt, pro Spiel ein-/ausschaltbar) mit
  Zahlungsstatus pro Spieler und einer Gesamtübersicht über alle Spiele
- Verlauf aller beendeten Spiele mit Lösch-Funktion
- Rangliste & Statistiken: Siege, Ø Punkte, Ø Platzierung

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

Schema ändern: `src/lib/server/db/schema.ts` anpassen, dann
`npm run db:generate`, um eine neue Migration unter `drizzle/` zu erzeugen.

## Mit Docker bauen & starten

```bash
docker compose up -d --build
```

**Wichtig:** In `docker-compose.yml` muss die Umgebungsvariable `ORIGIN`
exakt der URL entsprechen, über die du die App später aufrufst (Protokoll +
IP/Domain + Port). Ohne korrekten Wert schlagen alle Formulare (Spieler
anlegen, Runde eintragen, …) mit einem 403-Fehler fehl — das ist eine
CSRF-Schutzmaßnahme von SvelteKit. Beispiel: läuft die App unter
`http://192.168.178.15:1235`, muss auch `ORIGIN=http://192.168.178.15:1235`
gesetzt sein.

Die SQLite-Datenbank wird im Host-Ordner `./data` gespeichert, sodass sie
Container-Neustarts und -Updates übersteht.

## Einrichtung auf Unraid

1. Projektordner auf den Unraid-Server kopieren, z. B. nach
   `/mnt/user/appdata/romme-calculator-src` (per SMB-Share oder `git clone`).
2. In `docker-compose.yml` den Port und die `ORIGIN`-Variable an deine
   tatsächliche Zugriffs-URL anpassen.
3. Per SSH auf dem Unraid-Server in den Projektordner wechseln und
   ```bash
   docker compose up -d --build
   ```
   ausführen. Falls `docker compose` nicht verfügbar ist, kann über die
   Community-Apps das Plugin **Compose Manager** installiert werden.
4. Die App ist danach unter deiner konfigurierten URL erreichbar. Auf dem
   Smartphone im selben Netzwerk aufrufen und über "Zum Startbildschirm
   hinzufügen" als App-Icon installieren.

## Daten & Backup

Alle Daten liegen ausschließlich lokal in der Datei `romme.db` im
gemounteten `/data`-Ordner. Ein Backup besteht aus dem Kopieren dieses
Ordners (App vorher kurz stoppen, damit keine Schreibvorgänge laufen).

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
drizzle/               SQL-Migrationen
```
