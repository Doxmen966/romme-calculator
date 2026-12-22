import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import * as schema from './schema';
import { backupBeforeMigration, upgradeBlazorDatabase } from './upgrade';
import { DATABASE_URL } from '$app/env/private';

if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');

const migrationsFolder = 'drizzle';
const dbPath = resolve(DATABASE_URL);
mkdirSync(dirname(dbPath), { recursive: true });

const upgraded = upgradeBlazorDatabase(dbPath, (target) =>
	migrate(drizzle(target), { migrationsFolder })
);
if (upgraded) {
	console.log(
		`Daten der Blazor-Version übernommen: ${upgraded.players} Spieler, ${upgraded.games} Spiele. ` +
			`Original gesichert unter ${upgraded.backupPath}`
	);
}

export const client = new Database(dbPath);
client.pragma('journal_mode = WAL');
client.pragma('foreign_keys = ON');

export const db = drizzle(client, { schema });

// Migrationen laufen automatisch beim Start, vorher wird die Datenbank gesichert.
const backupPath = backupBeforeMigration(client, dbPath, migrationsFolder);
if (backupPath) console.log(`Datenbank vor dem Update gesichert unter ${backupPath}`);
migrate(db, { migrationsFolder });
