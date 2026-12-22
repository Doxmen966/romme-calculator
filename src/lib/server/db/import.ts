import type { Database } from 'better-sqlite3';
import { createHash } from 'node:crypto';

/**
 * Liest Romme-Datenbanken und fügt ihren Inhalt in eine Datenbank im aktuellen Format ein.
 * Unterstützt werden das aktuelle Format und das der früheren Blazor-Version (EF Core).
 */

type Row = Record<string, string | number | null>;

interface Snapshot {
	players: Row[];
	games: Row[];
	participants: Row[];
	rounds: Row[];
	scores: Row[];
}

export interface ImportResult {
	players: number;
	games: number;
	skippedGames: number;
}

export type DatabaseFormat = 'current' | 'blazor' | 'unknown';

function columns(db: Database, table: string): Set<string> {
	const rows = db.prepare('SELECT name FROM pragma_table_info(?)').all(table) as { name: string }[];
	return new Set(rows.map((r) => r.name));
}

export function detectFormat(db: Database): DatabaseFormat {
	// SQLite ignoriert Groß-/Kleinschreibung bei Tabellennamen, die Spalten sind aber eindeutig.
	const games = columns(db, 'games');
	if (games.has('StartedAt') && columns(db, 'GameParticipants').has('TurnOrder')) return 'blazor';
	if (games.has('started_at') && columns(db, 'game_participants').has('turn_order'))
		return 'current';
	return 'unknown';
}

/** EF Core speichert UTC-Zeiten als Text („2026-10-11 15:00:41.1234567“). */
function toUnixSeconds(value: string): number {
	const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(value);
	const ms = match ? Date.parse(`${match[1]}T${match[2]}Z`) : NaN;
	if (Number.isNaN(ms)) throw new Error(`Ungültiger Zeitstempel in der Datenbank: ${value}`);
	return Math.floor(ms / 1000);
}

/** Gleiche Quelle ergibt immer gleiche IDs, damit ein zweiter Import nichts verdoppelt. */
function stableId(...parts: (string | number | null)[]): string {
	const hex = createHash('sha256').update(JSON.stringify(parts)).digest('hex');
	return [8, 4, 4, 4, 12]
		.reduce<{ out: string[]; at: number }>(
			({ out, at }, length) => ({ out: [...out, hex.slice(at, at + length)], at: at + length }),
			{ out: [], at: 0 }
		)
		.out.join('-');
}

function readBlazor(db: Database): Snapshot {
	const all = (sql: string) => db.prepare(sql).all() as Row[];

	const playerIds = new Map<unknown, string>();
	const gameIds = new Map<unknown, string>();
	const participantIds = new Map<unknown, string>();
	const roundIds = new Map<unknown, string>();

	const oldGames = all('SELECT * FROM Games ORDER BY Id');
	const oldParticipants = all('SELECT * FROM GameParticipants ORDER BY Id');

	const players = all('SELECT * FROM Players ORDER BY Id').map((p) => {
		const id = stableId('player', p.Id, p.CreatedAt);
		playerIds.set(p.Id, id);
		return {
			id,
			name: p.Name,
			created_at: toUnixSeconds(String(p.CreatedAt)),
			is_archived: p.IsArchived
		};
	});

	for (const g of oldGames) gameIds.set(g.Id, stableId('game', g.Id, g.StartedAt));
	for (const p of oldParticipants) {
		participantIds.set(p.Id, stableId('participant', p.Id, gameIds.get(p.GameId) ?? null));
	}

	const games = oldGames.map((g) => ({
		id: gameIds.get(g.Id)!,
		started_at: toUnixSeconds(String(g.StartedAt)),
		finished_at: g.FinishedAt === null ? null : toUnixSeconds(String(g.FinishedAt)),
		status: g.Status === 1 ? 'finished' : 'in_progress',
		winner_participant_id:
			g.WinnerParticipantId === null ? null : (participantIds.get(g.WinnerParticipantId) ?? null),
		cents_per_point: null
	}));

	const participants = oldParticipants.map((p) => ({
		id: participantIds.get(p.Id)!,
		game_id: gameIds.get(p.GameId) ?? null,
		player_id: playerIds.get(p.PlayerId) ?? null,
		turn_order: p.TurnOrder,
		is_paid: 0
	}));

	const rounds = all('SELECT * FROM Rounds ORDER BY Id').map((r) => {
		const gameId = gameIds.get(r.GameId) ?? null;
		const id = stableId('round', r.Id, gameId);
		roundIds.set(r.Id, id);
		return {
			id,
			game_id: gameId,
			round_number: r.RoundNumber,
			created_at: toUnixSeconds(String(r.CreatedAt))
		};
	});

	const scores = all('SELECT * FROM RoundScores ORDER BY Id').map((s) => {
		const roundId = roundIds.get(s.RoundId) ?? null;
		return {
			id: stableId('score', s.Id, roundId),
			round_id: roundId,
			game_participant_id: participantIds.get(s.GameParticipantId) ?? null,
			points: s.Points
		};
	});

	return { players, games, participants, rounds, scores };
}

function readCurrent(db: Database): Snapshot {
	const all = (table: string) => db.prepare(`SELECT * FROM ${table}`).all() as Row[];
	return {
		players: all('players'),
		games: all('games'),
		participants: all('game_participants'),
		rounds: all('rounds'),
		scores: all('round_scores')
	};
}

const nameKey = (name: unknown) => String(name).trim().toLocaleLowerCase('de-DE');

/**
 * Fügt alle Spieler und Spiele aus `source` in `target` ein, ohne Vorhandenes zu ändern.
 * Bereits importierte Spiele werden übersprungen, gleichnamige Spieler zusammengeführt.
 * Läuft in einer Transaktion: entweder kommt alles an oder nichts.
 */
export function importInto(target: Database, source: Database): ImportResult {
	const format = detectFormat(source);
	if (format === 'unknown') throw new Error('Die Datei ist keine Romme-Rechner-Datenbank.');
	const snapshot = format === 'blazor' ? readBlazor(source) : readCurrent(source);

	const insertPlayer = target.prepare(
		`INSERT INTO players (id, name, created_at, is_archived)
		 VALUES (@id, @name, @created_at, @is_archived)`
	);
	const insertGame = target.prepare(
		`INSERT INTO games (id, started_at, finished_at, status, winner_participant_id, cents_per_point)
		 VALUES (@id, @started_at, @finished_at, @status, @winner_participant_id, @cents_per_point)`
	);
	const insertParticipant = target.prepare(
		`INSERT INTO game_participants (id, game_id, player_id, turn_order, is_paid)
		 VALUES (@id, @game_id, @player_id, @turn_order, @is_paid)`
	);
	const insertRound = target.prepare(
		`INSERT INTO rounds (id, game_id, round_number, created_at)
		 VALUES (@id, @game_id, @round_number, @created_at)`
	);
	const insertScore = target.prepare(
		`INSERT INTO round_scores (id, round_id, game_participant_id, points)
		 VALUES (@id, @round_id, @game_participant_id, @points)`
	);

	return target.transaction((): ImportResult => {
		const existing = target.prepare('SELECT id, name FROM players').all() as Row[];
		const existingIds = new Set(existing.map((p) => p.id));
		const existingByName = new Map(existing.map((p) => [nameKey(p.name), p.id]));

		const nameCount = new Map<string, number>();
		for (const p of snapshot.players) {
			nameCount.set(nameKey(p.name), (nameCount.get(nameKey(p.name)) ?? 0) + 1);
		}

		const playerIds = new Map<unknown, unknown>();
		let newPlayers = 0;
		for (const player of snapshot.players) {
			const key = nameKey(player.name);
			// Zwei gleichnamige Spieler in der Quelle sind verschiedene Personen: nicht zusammenlegen.
			const sameName = nameCount.get(key) === 1 ? existingByName.get(key) : undefined;
			if (existingIds.has(player.id)) {
				playerIds.set(player.id, player.id);
			} else if (sameName !== undefined) {
				playerIds.set(player.id, sameName);
			} else {
				insertPlayer.run(player);
				playerIds.set(player.id, player.id);
				newPlayers++;
			}
		}

		const gameExists = target.prepare('SELECT 1 FROM games WHERE id = ?');
		const newGames = snapshot.games.filter((g) => !gameExists.get(g.id));
		const newGameIds = new Set(newGames.map((g) => g.id));
		for (const game of newGames) insertGame.run(game);

		for (const p of snapshot.participants) {
			if (newGameIds.has(p.game_id)) {
				insertParticipant.run({ ...p, player_id: playerIds.get(p.player_id) ?? null });
			}
		}

		const newRoundIds = new Set<unknown>();
		for (const round of snapshot.rounds) {
			if (!newGameIds.has(round.game_id)) continue;
			insertRound.run(round);
			newRoundIds.add(round.id);
		}
		for (const score of snapshot.scores) {
			if (newRoundIds.has(score.round_id)) insertScore.run(score);
		}

		return {
			players: newPlayers,
			games: newGames.length,
			skippedGames: snapshot.games.length - newGames.length
		};
	})();
}
