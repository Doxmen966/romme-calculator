import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { readFileSync } from 'node:fs';

export const createSchema = (client: Database.Database) =>
	migrate(drizzle(client), { migrationsFolder: 'drizzle' });

export interface BlazorGame {
	id: number;
	startedAt: string;
	finishedAt: string | null;
	/** Spieler-IDs in Geber-Reihenfolge */
	players: number[];
	/** Punkte je Runde in derselben Reihenfolge */
	rounds: number[][];
}

/** Legt eine Datenbank an, wie sie die frühere Blazor-Version geschrieben hat. */
export function createBlazorDatabase(
	path: string,
	players: { id: number; name: string; archived?: boolean }[],
	games: BlazorGame[]
) {
	const db = new Database(path);
	db.pragma('journal_mode = WAL');
	db.pragma('foreign_keys = OFF');
	db.exec(readFileSync('tests/blazor-schema.sql', 'utf8'));

	for (const p of players) {
		db.prepare('INSERT INTO Players VALUES (?, ?, ?, ?)').run(
			p.id,
			p.name,
			'2026-10-11 15:00:41.1234567',
			p.archived ? 1 : 0
		);
	}
	for (const game of games) {
		const ids = game.players.map(
			(playerId, order) =>
				db
					.prepare('INSERT INTO GameParticipants (GameId, PlayerId, TurnOrder) VALUES (?, ?, ?)')
					.run(game.id, playerId, order).lastInsertRowid
		);
		const totals = ids.map((_, i) => game.rounds.reduce((sum, r) => sum + r[i], 0));
		db.prepare('INSERT INTO Games VALUES (?, ?, ?, ?, ?)').run(
			game.id,
			game.startedAt,
			game.finishedAt,
			game.finishedAt ? 1 : 0,
			game.finishedAt ? ids[totals.indexOf(Math.min(...totals))] : null
		);
		game.rounds.forEach((points, i) => {
			const roundId = db
				.prepare('INSERT INTO Rounds (GameId, RoundNumber, CreatedAt) VALUES (?, ?, ?)')
				.run(game.id, i + 1, game.startedAt).lastInsertRowid;
			points.forEach((value, j) =>
				db
					.prepare('INSERT INTO RoundScores (RoundId, GameParticipantId, Points) VALUES (?, ?, ?)')
					.run(roundId, ids[j], value)
			);
		});
	}
	db.close();
}
