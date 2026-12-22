FROM node:26-alpine AS build
WORKDIR /app

# better-sqlite3 kompiliert sich beim Installieren immer aus dem Quellcode (kein Prebuilt-Binary),
# dafür wird ein C/C++-Build-Toolchain benötigt.
RUN apk add --no-cache python3 make g++

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Nur für den Build-Schritt benötigt (SvelteKit validiert Env-Variablen beim Bauen);
# der tatsächliche Pfad zur Datenbank wird zur Laufzeit über DATABASE_URL gesetzt.
ENV DATABASE_URL=build-placeholder.db
RUN npm run build
RUN npm prune --omit=dev

FROM node:26-alpine AS final
WORKDIR /app

COPY --from=build /app/build build/
COPY --from=build /app/node_modules node_modules/
COPY --from=build /app/package.json package.json
COPY --from=build /app/drizzle drizzle/

ENV NODE_ENV=production
ENV PORT=8080
ENV DATABASE_URL=/data/romme.db
# Erlaubt den Import größerer Backup-Dateien (Standard wären 512 KB).
ENV BODY_SIZE_LIMIT=50M

EXPOSE 8080
VOLUME ["/data"]

HEALTHCHECK --interval=60s --timeout=5s --start-period=30s \
	CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

CMD ["node", "build"]
