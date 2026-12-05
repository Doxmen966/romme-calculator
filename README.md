# Romme Rechner

Ein mobiloptimierter Punkte-Rechner für Romme-Abende. Gebaut als ASP.NET Core
Blazor Web App (.NET 10, Server-Interaktivität), Daten werden ausschließlich
lokal in einer SQLite-Datei gespeichert. Läuft als Docker-Container, z. B. auf
einem Unraid-Server, und wird vom Smartphone-Browser aus bedient (als PWA auf
den Homescreen installierbar).

## Funktionen

- Spielerverwaltung (anlegen, umbenennen, entfernen)
- Neues Spiel mit 2–6 Spielern starten; die Auswahlreihenfolge legt fest, wer
  zuerst gibt und in welcher Reihenfolge das Geben rotiert
- Rundenweise Punkteeingabe mit laufender Summe pro Spieler
- Anzeige, wer in der nächsten Runde gibt
- Spiel beenden → Gewinner ist, wer die wenigsten Punkte hat
- Verlauf aller beendeten Spiele
- Rangliste & Statistiken: Siege, Punkte pro Runde, höchste Rundenpunktzahl,
  Punkteverlauf im Spiel (Anfang vs. Ende)

## Tech-Stack

- .NET 10 / ASP.NET Core Blazor Web App (Interactive Server Render Mode)
- Entity Framework Core + SQLite (Datei unter `/data/romme.db` im Container)
- Kein Login — die App ist für den Betrieb im eigenen Heimnetz gedacht

## Lokale Entwicklung

Voraussetzung: [.NET 10 SDK](https://dotnet.microsoft.com/download).

```bash
dotnet run --project src/RommeCalculator
```

Die App ist danach unter `http://localhost:5019` erreichbar. Beim ersten
Start wird automatisch eine SQLite-Datenbank unter
`src/RommeCalculator/App_Data/romme.db` angelegt (EF Core Migrationen laufen
automatisch beim Programmstart).

## Mit Docker bauen & starten

```bash
docker compose up -d --build
```

Die App läuft danach auf Port `8080` (`http://<server-ip>:8080`). Die
SQLite-Datenbank und die Data-Protection-Keys werden im Host-Ordner `./data`
gespeichert (siehe `docker-compose.yml`), sodass sie Container-Neustarts und
-Updates überleben.

## Einrichtung auf Unraid

1. Projektordner auf den Unraid-Server kopieren, z. B. nach
   `/mnt/user/appdata/romme-calculator-src` (per SMB-Share oder `scp`).
2. In `docker-compose.yml` den Volume-Pfad bei Bedarf auf einen Unraid-Appdata-
   Pfad anpassen, z. B.:
   ```yaml
   volumes:
     - /mnt/user/appdata/romme-calculator:/data
   ```
3. Per SSH auf dem Unraid-Server in den Projektordner wechseln und
   ```bash
   docker compose up -d --build
   ```
   ausführen. Falls `docker compose` nicht verfügbar ist, kann über die
   Community-Apps das Plugin **Compose Manager** installiert werden — dort
   lässt sich der gleiche `docker-compose.yml`-Inhalt als neuer Stack
   einfügen und starten.
4. Alternativ: Image einmal mit `docker build -t romme-calculator .` bauen und
   anschließend über die Unraid-Docker-Oberfläche einen Container manuell
   anlegen (Image: `romme-calculator`, Port `8080:8080`, Pfad-Mapping
   `/mnt/user/appdata/romme-calculator` → `/data`).
5. Die App ist danach unter `http://<unraid-ip>:8080` erreichbar. Auf dem
   Smartphone im selben Netzwerk aufrufen und über "Zum Startbildschirm
   hinzufügen" als App-Icon installieren.

## Daten & Backup

Alle Daten liegen ausschließlich lokal in der Datei `romme.db` im
gemounteten `/data`-Ordner. Ein Backup besteht aus dem Kopieren dieses
Ordners (App vorher kurz stoppen, damit keine Schreibvorgänge laufen).

## Projektstruktur

```
src/RommeCalculator/
  Models/       Datenmodell (Player, Game, GameParticipant, Round, RoundScore)
  Data/         EF Core DbContext + Migrationen
  Services/     Geschäftslogik (Spieler, Spiele, Statistiken)
  Components/   Blazor-Seiten und Layout
```
