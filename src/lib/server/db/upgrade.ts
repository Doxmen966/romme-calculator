import Database from 'better-sqlite3';
import { copyFileSync, existsSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { detectFormat, importInto, type ImportResult } from './import.ts';

/**
 * Wandelt eine Datenbank der früheren Blazor-Version ins aktuelle Format um. Beide Versionen nutzen
 * dieselbe Datei (`/data/romme.db`), deshalb passiert das automatisch beim ersten Start.
 *
 * Die Originaldatei wird vorher kopiert. Die neue Datenbank entsteht in einer Nebendatei und ersetzt
 * das Original erst am Ende in einem Schritt: Bricht etwas ab, bleibt das Original unverändert.
 */
export function upgradeBlazorDatabase(
	dbPath: string,
	createSchema: (client: Database.Database) => void
): (ImportResult & { backupPath: string }) | null {
	if (!existsSync(dbPath)) return null;

	const source = new Database(dbPath);
	let result: ImportResult;
	const tempPath = `${dbPath}.migrating`;

	try {
		if (detectFormat(source) !== 'blazor') return null;

		// Schreibt das WAL zurück, damit die Datei allein vollständig ist. Klappt nur, wenn kein
		// anderer Prozess (z. B. der alte Container) die Datenbank noch geöffnet hat.
		if (source.pragma('journal_mode = DELETE', { simple: true }) !== 'delete') {
			throw new Error('Die alte Datenbank ist noch in Benutzung. Läuft der alte Container noch?');
		}

		for (const suffix of ['', '-journal', '-wal', '-shm'])
			rmSync(tempPath + suffix, { force: true });
		const target = new Database(tempPath);
		try {
			target.pragma('foreign_keys = ON');
			createSchema(target);
			result = importInto(target, source);
			assertSameCounts(source, target);
		} finally {
			target.close();
		}
	} finally {
		source.close();
	}

	let backupPath = join(dirname(dbPath), 'romme.blazor-backup.db');
	if (existsSync(backupPath)) backupPath = backupPath.replace(/\.db$/, `-${Date.now()}.db`);
	copyFileSync(dbPath, backupPath);
	renameSync(tempPath, dbPath);

	return { ...result, backupPath };
}

/**
 * Sichert eine vorhandene Datenbank, bevor eine neue App-Version ihr Schema ändert. Ohne anstehende
 * Änderung passiert nichts. Liefert den Pfad der Sicherung, falls eine angelegt wurde.
 */
export function backupBeforeMigration(
	client: Database.Database,
	dbPath: string,
	migrationsFolder: string
): string | null {
	const journal = JSON.parse(
		readFileSync(join(migrationsFolder, 'meta', '_journal.json'), 'utf8')
	) as { entries: { when: number; tag: string }[] };
	const newest = journal.entries.at(-1);

	const isNew = !client
		.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'")
		.get();
	if (!newest || isNew) return null;

	const applied = client.prepare('SELECT max(created_at) FROM __drizzle_migrations').pluck().get();
	if (applied === null || Number(applied) >= newest.when) return null;

	// Existiert die Sicherung schon, ist ein früherer Versuch gescheitert: Sie bleibt der letzte
	// Stand vor der Änderung.
	const backupPath = join(dirname(dbPath), `romme.backup-vor-${newest.tag}.db`);
	if (existsSync(backupPath)) return null;

	const tempPath = `${backupPath}.tmp`;
	rmSync(tempPath, { force: true });
	client.prepare('VACUUM INTO ?').run(tempPath);
	renameSync(tempPath, backupPath);
	return backupPath;
}

function assertSameCounts(source: Database.Database, target: Database.Database) {
	const count = (db: Database.Database, table: string) =>
		db.prepare(`SELECT count(*) FROM ${table}`).pluck().get() as number;

	for (const [before, after] of [
		['Players', 'players'],
		['Games', 'games'],
		['GameParticipants', 'game_participants'],
		['Rounds', 'rounds'],
		['RoundScores', 'round_scores']
	]) {
		const expected = count(source, before);
		const actual = count(target, after);
		if (expected !== actual) {
			throw new Error(`Datenübernahme unvollständig (${before}: ${actual} von ${expected}).`);
		}
	}
}
