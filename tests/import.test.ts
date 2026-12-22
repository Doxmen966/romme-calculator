import assert from 'node:assert/strict';
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import Database from 'better-sqlite3';
import { importInto } from '../src/lib/server/db/import.ts';
import { backupBeforeMigration, upgradeBlazorDatabase } from '../src/lib/server/db/upgrade.ts';
import { createBlazorDatabase, createSchema } from './helpers.ts';

let dir: string;
let path: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), 'romme-test-'));
	path = join(dir, 'romme.db');
});
afterEach(() => rmSync(dir, { recursive: true }));

const players = [
	{ id: 1, name: 'Anna' },
	{ id: 2, name: 'Ben' },
	{ id: 5, name: 'Chris', archived: true }
];
const games = [
	{
		id: 3,
		startedAt: '2026-11-21 15:34:10.5',
		finishedAt: '2026-11-21 17:37:00',
		players: [5, 1, 2],
		rounds: [
			[0, 12, 30],
			[25, 0, 7]
		]
	},
	{ id: 7, startedAt: '2026-11-22 10:00:00', finishedAt: null, players: [2, 1], rounds: [[5, 0]] }
];

function emptyDatabase() {
	const db = new Database(':memory:');
	db.pragma('foreign_keys = ON');
	createSchema(db);
	return db;
}

const count = (db: Database.Database, table: string) =>
	db.prepare(`SELECT count(*) FROM ${table}`).pluck().get();

test('wandelt eine Blazor-Datenbank vollständig um und sichert das Original', () => {
	createBlazorDatabase(path, players, games);

	const result = upgradeBlazorDatabase(path, createSchema);
	assert.equal(result?.players, 3);
	assert.equal(result?.games, 2);
	assert.ok(existsSync(result.backupPath));
	assert.deepEqual(readdirSync(dir).sort(), ['romme.blazor-backup.db', 'romme.db']);

	const db = new Database(path);
	assert.deepEqual(
		db
			.prepare(
				`SELECT p.name, r.round_number AS round, s.points FROM round_scores s
				 JOIN rounds r ON r.id = s.round_id
				 JOIN game_participants gp ON gp.id = s.game_participant_id
				 JOIN players p ON p.id = gp.player_id
				 JOIN games g ON g.id = gp.game_id AND g.status = 'finished'
				 ORDER BY round, gp.turn_order`
			)
			.all(),
		[
			{ name: 'Chris', round: 1, points: 0 },
			{ name: 'Anna', round: 1, points: 12 },
			{ name: 'Ben', round: 1, points: 30 },
			{ name: 'Chris', round: 2, points: 25 },
			{ name: 'Anna', round: 2, points: 0 },
			{ name: 'Ben', round: 2, points: 7 }
		]
	);
	assert.deepEqual(
		db
			.prepare(
				`SELECT g.started_at, g.finished_at, p.name AS winner FROM games g
				 JOIN game_participants gp ON gp.id = g.winner_participant_id
				 JOIN players p ON p.id = gp.player_id`
			)
			.all(),
		[
			{
				started_at: Date.UTC(2026, 10, 21, 15, 34, 10) / 1000,
				finished_at: Date.UTC(2026, 10, 21, 17, 37, 0) / 1000,
				winner: 'Anna'
			}
		]
	);
	assert.equal(db.prepare("SELECT is_archived FROM players WHERE name = 'Chris'").pluck().get(), 1);
	db.close();
	assert.equal(upgradeBlazorDatabase(path, createSchema), null, 'zweiter Start ändert nichts');
});

test('lässt das Original unverändert, wenn die Umwandlung scheitert', () => {
	createBlazorDatabase(path, players, games);
	const broken = new Database(path);
	broken.pragma('foreign_keys = OFF');
	broken.exec("UPDATE Rounds SET CreatedAt = 'kaputt'");
	broken.pragma('journal_mode = DELETE');
	broken.close();
	const before = readFileSync(path);

	assert.throws(() => upgradeBlazorDatabase(path, createSchema), /Ungültiger Zeitstempel/);
	assert.deepEqual(readFileSync(path), before);
});

test('startet nicht, solange die alte App die Datenbank noch benutzt', () => {
	createBlazorDatabase(path, players, games);
	const other = new Database(path);
	other.prepare('SELECT * FROM Players').all();
	try {
		assert.throws(() => upgradeBlazorDatabase(path, createSchema));
	} finally {
		other.close();
	}
	assert.equal(upgradeBlazorDatabase(path, createSchema)?.games, 2);
});

test('wiederholter Import verdoppelt nichts und führt gleichnamige Spieler zusammen', () => {
	createBlazorDatabase(path, players, games);
	const source = new Database(path);
	const target = emptyDatabase();
	target.exec("INSERT INTO players (id, name, created_at) VALUES ('x', 'anna', 0)");

	assert.deepEqual(importInto(target, source), { players: 2, games: 2, skippedGames: 0 });
	assert.deepEqual(importInto(target, source), { players: 0, games: 0, skippedGames: 2 });
	assert.equal(count(target, 'players'), 3);
	assert.equal(count(target, 'round_scores'), 8);

	const copy = emptyDatabase();
	assert.equal(
		importInto(copy, target).games,
		2,
		'aktuelles Format lässt sich ebenfalls importieren'
	);
	source.close();
});

test('lehnt fremde Datenbanken ab', () => {
	assert.throws(() => importInto(emptyDatabase(), new Database(':memory:')), /keine Romme/);
});

test('sichert die Datenbank nur vor einer anstehenden Schema-Änderung', () => {
	const db = new Database(path);
	assert.equal(backupBeforeMigration(db, path, 'drizzle'), null, 'neue Datenbank');
	createSchema(db);
	db.exec("INSERT INTO players (id, name, created_at) VALUES ('x', 'Anna', 0)");
	assert.equal(backupBeforeMigration(db, path, 'drizzle'), null, 'Schema ist aktuell');

	const folder = join(dir, 'drizzle');
	mkdirSync(join(folder, 'meta'), { recursive: true });
	writeFileSync(
		join(folder, 'meta', '_journal.json'),
		JSON.stringify({ entries: [{ when: Date.UTC(2100, 0), tag: '0001_neu' }] })
	);
	const backupPath = backupBeforeMigration(db, path, folder);
	assert.ok(backupPath);
	const backup = new Database(backupPath);
	assert.equal(backup.prepare('SELECT name FROM players').pluck().get(), 'Anna');
	backup.close();
	assert.equal(backupBeforeMigration(db, path, folder), null, 'vorhandene Sicherung bleibt');
	db.close();
});
