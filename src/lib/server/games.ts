import { db } from './db';
import { gameParticipants, games, players, roundScores, rounds } from './db/schema';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { getStandings } from '#lib/scoring.js';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
const MAX_POINTS = 9999;

const gameWithRelations = {
	with: {
		participants: { with: { player: true }, orderBy: gameParticipants.turnOrder },
		rounds: { with: { scores: true }, orderBy: rounds.roundNumber }
	}
} as const;

export type GameWithRelations = NonNullable<ReturnType<typeof getGame>>;
export type ParticipantWithPlayer = GameWithRelations['participants'][number];
export type RoundWithScores = GameWithRelations['rounds'][number];
export type PointsByParticipant = Record<string, number>;

/** Teilnehmer sind nach Geber-Reihenfolge sortiert, Runden nach Rundennummer. */
export function getGame(gameId: string) {
	return db.query.games.findFirst({ where: eq(games.id, gameId), ...gameWithRelations }).sync();
}

export function getInProgressGames() {
	return db.query.games
		.findMany({
			where: eq(games.status, 'in_progress'),
			orderBy: desc(games.startedAt),
			...gameWithRelations
		})
		.sync();
}

export function getFinishedGames() {
	return db.query.games
		.findMany({
			where: eq(games.status, 'finished'),
			orderBy: desc(games.finishedAt),
			...gameWithRelations
		})
		.sync();
}

function requireGame(gameId: string): GameWithRelations {
	const game = getGame(gameId);
	if (!game) throw new Error('Spiel wurde nicht gefunden.');
	return game;
}

function requireRunningGame(gameId: string): GameWithRelations {
	const game = requireGame(gameId);
	if (game.status !== 'in_progress') throw new Error('Das Spiel ist bereits beendet.');
	return game;
}

export function getNextRoundNumber(game: Pick<GameWithRelations, 'rounds'>): number {
	return Math.max(0, ...game.rounds.map((r) => r.roundNumber)) + 1;
}

export function createGame(playerIdsInOrder: string[], centsPerPoint: number | null): string {
	if (playerIdsInOrder.length < MIN_PLAYERS || playerIdsInOrder.length > MAX_PLAYERS) {
		throw new Error(`Ein Spiel benötigt zwischen ${MIN_PLAYERS} und ${MAX_PLAYERS} Spieler.`);
	}
	if (new Set(playerIdsInOrder).size !== playerIdsInOrder.length) {
		throw new Error('Jeder Spieler darf nur einmal ausgewählt werden.');
	}

	return db.transaction((tx) => {
		const known = tx.select().from(players).where(inArray(players.id, playerIdsInOrder)).all();
		if (known.length !== playerIdsInOrder.length) {
			throw new Error('Mindestens ein Spieler existiert nicht mehr.');
		}

		const game = tx.insert(games).values({ centsPerPoint }).returning().get();
		tx.insert(gameParticipants)
			.values(
				playerIdsInOrder.map((playerId, turnOrder) => ({ gameId: game.id, playerId, turnOrder }))
			)
			.run();
		return game.id;
	});
}

function assertValidPoints(game: GameWithRelations, points: PointsByParticipant) {
	const ids = Object.keys(points);
	if (ids.length !== game.participants.length || !game.participants.every((p) => p.id in points)) {
		throw new Error('Es müssen für alle Spieler Punkte angegeben werden.');
	}
	if (!Object.values(points).every((p) => Number.isInteger(p) && Math.abs(p) <= MAX_POINTS)) {
		throw new Error('Bitte nur ganze Zahlen als Punkte eingeben.');
	}
}

/**
 * `expectedRoundNumber` ist die Rundennummer, die beim Eintragen angezeigt wurde. Weicht sie ab, hat
 * jemand anderes (oder ein doppelter Tipp) die Runde schon gespeichert.
 */
export function addRound(gameId: string, expectedRoundNumber: number, points: PointsByParticipant) {
	db.transaction((tx) => {
		const game = requireRunningGame(gameId);
		assertValidPoints(game, points);

		const roundNumber = getNextRoundNumber(game);
		if (roundNumber !== expectedRoundNumber) {
			throw new Error(
				`Runde ${expectedRoundNumber} wurde inzwischen geändert, vielleicht auf einem anderen Gerät. ` +
					'Bitte prüfe den Punktestand.'
			);
		}

		const round = tx.insert(rounds).values({ gameId, roundNumber }).returning().get();
		tx.insert(roundScores)
			.values(
				Object.entries(points).map(([gameParticipantId, value]) => ({
					roundId: round.id,
					gameParticipantId,
					points: value
				}))
			)
			.run();
	});
}

/** Korrigiert eine Runde, auch nach Spielende (dann wird der Gewinner neu bestimmt). */
export function updateRound(gameId: string, roundId: string, points: PointsByParticipant) {
	db.transaction((tx) => {
		const game = requireGame(gameId);
		if (!game.rounds.some((r) => r.id === roundId)) throw new Error('Runde wurde nicht gefunden.');
		assertValidPoints(game, points);

		for (const [gameParticipantId, value] of Object.entries(points)) {
			tx.update(roundScores)
				.set({ points: value })
				.where(
					and(
						eq(roundScores.roundId, roundId),
						eq(roundScores.gameParticipantId, gameParticipantId)
					)
				)
				.run();
		}

		if (game.status === 'finished') {
			tx.update(games)
				.set({ winnerParticipantId: getStandings(requireGame(gameId))[0].participantId })
				.where(eq(games.id, gameId))
				.run();
		}
	});
}

/** Löscht die letzte Runde. `roundId` verhindert, dass ein doppelter Tipp zwei Runden löscht. */
export function deleteLastRound(gameId: string, roundId: string) {
	db.transaction((tx) => {
		const last = requireRunningGame(gameId).rounds.at(-1);
		if (last?.id !== roundId) throw new Error('Nur die letzte Runde kann gelöscht werden.');
		tx.delete(rounds).where(eq(rounds.id, roundId)).run();
	});
}

export function finishGame(gameId: string) {
	db.transaction((tx) => {
		const game = requireRunningGame(gameId);
		if (game.rounds.length === 0) {
			throw new Error('Ein Spiel ohne Runden kann nicht beendet werden.');
		}
		tx.update(games)
			.set({
				status: 'finished',
				finishedAt: new Date(),
				winnerParticipantId: getStandings(game)[0].participantId
			})
			.where(eq(games.id, gameId))
			.run();
	});
}

/** Setzt ein (versehentlich) beendetes Spiel fort. */
export function reopenGame(gameId: string) {
	requireGame(gameId);
	db.update(games)
		.set({ status: 'in_progress', finishedAt: null, winnerParticipantId: null })
		.where(eq(games.id, gameId))
		.run();
}

export function deleteGame(gameId: string) {
	db.delete(games).where(eq(games.id, gameId)).run();
}

export function setParticipantPaid(participantId: string, isPaid: boolean) {
	db.update(gameParticipants).set({ isPaid }).where(eq(gameParticipants.id, participantId)).run();
}
