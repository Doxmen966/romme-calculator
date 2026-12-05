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

EXPOSE 8080
VOLUME ["/data"]

CMD ["node", "build"]
