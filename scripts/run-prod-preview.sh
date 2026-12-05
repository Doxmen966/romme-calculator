#!/bin/sh
# Lokaler Test des Produktions-Builds (entspricht dem, was im Docker-Container läuft).
# Nur für Entwicklungszwecke, nicht Teil des Docker-Images.
export NODE_ENV=production
export PORT=5174
export DATABASE_URL=data/prod-preview.db
export ORIGIN=http://localhost:5174
exec node build
