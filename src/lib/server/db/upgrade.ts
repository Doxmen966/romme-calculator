import Database from 'better-sqlite3';
import { copyFileSync, existsSync, renameSync, rmSync } from 'node:fs';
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
