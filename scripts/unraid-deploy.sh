#!/bin/bash
# Installiert oder aktualisiert den Rommé-Rechner auf einem Unraid-Server (als root ausführen).
# Baut zuerst, sichert dann die Daten und kehrt bei Fehlern zum alten Container zurück.
#
# Optional: PORT=1235  DATA_DIR=/mnt/user/appdata/romme-calculator/data
set -euo pipefail

name=romme-calculator
stamp=$(date +%Y%m%d-%H%M%S)
old_name="$name-old-$stamp"
port=${PORT:-1235}
source_dir=$(cd "$(dirname "$0")/.." && pwd)

has_old=false
if docker container inspect "$name" >/dev/null 2>&1; then
	has_old=true
	mounted=$(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Source}}{{end}}{{end}}' "$name")
	data_dir=${DATA_DIR:-$mounted}
	if [ -z "$data_dir" ]; then
		echo "Der Container '$name' hat keinen Datenordner unter /data. Bitte DATA_DIR angeben." >&2
		exit 1
	fi
else
	data_dir=${DATA_DIR:-/mnt/user/appdata/romme-calculator/data}
fi
backup_dir="$data_dir-backup-$stamp"

echo "==> Baue neues Image (die bisherige App läuft weiter)"
docker build -t "$name:$stamp" -t "$name:latest" "$source_dir"

rollback() {
	trap - ERR
	echo "!!! Fehlgeschlagen, stelle den alten Stand wieder her" >&2
	if docker container inspect "$name" >/dev/null 2>&1; then
		docker logs --tail 30 "$name" >&2 || true
	fi
	if docker container inspect "$old_name" >/dev/null 2>&1; then
		docker rm -f "$name" >/dev/null 2>&1 || true
		if [ -d "$backup_dir" ]; then
			mv "$data_dir" "$data_dir-failed-$stamp"
			cp -a "$backup_dir" "$data_dir"
		fi
		docker rename "$old_name" "$name"
		docker update --restart unless-stopped "$name" >/dev/null
	fi
	if [ "$has_old" = true ]; then
		docker start "$name" >/dev/null
		echo "Die alte App läuft wieder." >&2
	fi
	exit 1
}
trap rollback ERR

if [ "$has_old" = true ]; then
	echo "==> Stoppe die alte App und sichere $data_dir"
	docker stop "$name" >/dev/null
	cp -a "$data_dir" "$backup_dir.tmp"
	mv "$backup_dir.tmp" "$backup_dir"
	docker update --restart no "$name" >/dev/null
	docker rename "$name" "$old_name"
else
	mkdir -p "$data_dir"
fi

echo "==> Starte die neue App"
docker run -d --name "$name" --restart unless-stopped \
	-p "$port:8080" -v "$data_dir:/data" \
	--label 'net.unraid.docker.webui=http://[IP]:[PORT:8080]/' \
	"$name:$stamp" >/dev/null

ready=false
for _ in $(seq 1 30); do
	if curl -fs -m 5 -o /dev/null "http://127.0.0.1:$port/"; then
		ready=true
		break
	fi
	sleep 2
done
[ "$ready" = true ]
trap - ERR

docker logs "$name"
echo "==> Fertig: http://$(hostname -I 2>/dev/null | awk '{print $1}'):$port"
if [ "$has_old" = true ]; then
	echo "    Datensicherung: $backup_dir"
	echo "    Alter Container: $old_name (kann später gelöscht werden)"
fi
