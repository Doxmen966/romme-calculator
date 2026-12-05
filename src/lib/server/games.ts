import { db } from './db';
import { gameParticipants, games, roundScores, rounds } from './db/schema';
import { and, desc, eq, inArray } from 'drizzle-orm';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;

const gameWithRelations = {
	with: {
		participants: { with: { player: true } },
		rounds: { with: { scores: true } },
		winnerParticipant: { with: { player: true } }
	}
} as const;

export type GameWithRelations = NonNullable<
	Awaited<ReturnType<typeof db.query.games.findFirst<typeof gameWithRelations>>>
>;
export type ParticipantWithPlayer = GameWithRelations['participants'][number];
export type RoundWithScores = GameWithRelations['rounds'][number];

export async function getInProgressGames() {
	return db.query.games.findMany({
		where: eq(games.status, 'in_progress'),
		orderBy: desc(games.startedAt),
		with: { participants: { with: { player: true } } }
	});
}

export async function getFinishedGames() {
	return db.query.games.findMany({
		where: eq(games.status, 'finished'),
		orderBy: desc(games.finishedAt),
		with: {
			participants: { with: { player: true } },
			rounds: true,
			winnerParticipant: { with: { player: true } }
		}
	});
}

export async function getGame(gameId: string): Promise<GameWithRelations | undefined> {
	return db.query.games.findFirst({
		where: eq(games.id, gameId),
		...gameWithRelations
	});
}

export async function createGame(
	playerIdsInOrder: string[],
	centsPerPoint: number | null
): Promise<GameWithRelations> {
	if (playerIdsInOrder.length < MIN_PLAYERS || playerIdsInOrder.length > MAX_PLAYERS) {
		throw new Error(`Ein Spiel benötigt zwischen ${MIN_PLAYERS} und ${MAX_PLAYERS} Spieler.`);
	}
	if (new Set(playerIdsInOrder).size !== playerIdsInOrder.length) {
		throw new Error('Jeder Spieler darf nur einmal ausgewählt werden.');
	}

	const [game] = await db.insert(games).values({ centsPerPoint }).returning();

	await db.insert(gameParticipants).values(
		playerIdsInOrder.map((playerId, index) => ({
			gameId: game.id,
			playerId,
			turnOrder: index
		}))
	);

	return (await getGame(game.id))!;
}

function orderedParticipants(game: Pick<GameWithRelations, 'participants'>) {
	return [...game.participants].sort((a, b) => a.turnOrder - b.turnOrder);
}

/** Anzahl Runden für einen vollen Geber-Durchlauf (= Anzahl Spieler). */
export function getCycleLength(game: Pick<GameWithRelations, 'participants'>): number {
	return game.participants.length;
}

/** Wer in Runde `roundNumber` (1-basiert) gibt bzw. geben wird. */
export function getDealerForRoundNumber(
	game: Pick<GameWithRelations, 'participants'>,
	roundNumber: number
): ParticipantWithPlayer {
	const ordered = orderedParticipants(game);
	return ordered[(roundNumber - 1) % ordered.length];
}

/** Wer in der nächsten, noch nicht gespielten Runde gibt. */
export function getCurrentDealer(game: GameWithRelations): ParticipantWithPlayer {
	return getDealerForRoundNumber(game, game.rounds.length + 1);
}

export function getTotalScores(game: GameWithRelations): Record<string, number> {
	const totals: Record<string, number> = {};
	for (const p of game.participants) totals[p.id] = 0;
	for (const round of game.rounds) {
		for (const score of round.scores) {
			totals[score.gameParticipantId] = (totals[score.gameParticipantId] ?? 0) + score.points;
		}
	}
	return totals;
}

export type RoundCumulative = {
	roundNumber: number;
	cumulativeByParticipant: Record<string, number>;
};

export function getCumulativeScoresByRound(game: GameWithRelations): RoundCumulative[] {
	const running: Record<string, number> = {};
	for (const p of game.participants) running[p.id] = 0;

	return [...game.rounds]
		.sort((a, b) => a.roundNumber - b.roundNumber)
		.map((round) => {
			for (const score of round.scores) {
				running[score.gameParticipantId] = (running[score.gameParticipantId] ?? 0) + score.points;
			}
			return { roundNumber: round.roundNumber, cumulativeByParticipant: { ...running } };
		});
}

function assertAllParticipantsCovered(
	game: GameWithRelations,
	pointsByParticipantId: Record<string, number>
) {
	const participantIds = new Set(game.participants.map((p) => p.id));
	const givenIds = new Set(Object.keys(pointsByParticipantId));
	if (
		participantIds.size !== givenIds.size ||
		![...participantIds].every((id) => givenIds.has(id))
	) {
		throw new Error('Es müssen für alle Spieler Punkte angegeben werden.');
	}
}

export async function addRound(gameId: string, pointsByParticipantId: Record<string, number>) {
	const game = await getGame(gameId);
	if (!game) throw new Error('Spiel wurde nicht gefunden.');
	if (game.status !== 'in_progress') throw new Error('Das Spiel ist bereits beendet.');

	assertAllParticipantsCovered(game, pointsByParticipantId);

	const [round] = await db
		.insert(rounds)
		.values({ gameId, roundNumber: game.rounds.length + 1 })
		.returning();

	await db.insert(roundScores).values(
		Object.entries(pointsByParticipantId).map(([gameParticipantId, points]) => ({
			roundId: round.id,
			gameParticipantId,
			points
		}))
	);

	return (await getGame(gameId))!;
}

/** Korrigiert die Punkte einer bereits gespeicherten Runde; funktioniert auch nach Spielende
 * (dann wird der Gewinner neu berechnet). */
export async function updateRound(
	gameId: string,
	roundId: string,
	pointsByParticipantId: Record<string, number>
) {
	const game = await getGame(gameId);
	if (!game) throw new Error('Spiel wurde nicht gefunden.');

	const round = game.rounds.find((r) => r.id === roundId);
	if (!round) throw new Error('Runde wurde nicht gefunden.');

	assertAllParticipantsCovered(game, pointsByParticipantId);

	for (const [gameParticipantId, points] of Object.entries(pointsByParticipantId)) {
		await db
			.update(roundScores)
			.set({ points })
			.where(
				and(eq(roundScores.roundId, roundId), eq(roundScores.gameParticipantId, gameParticipantId))
			);
	}

	if (game.status === 'finished') {
		const updatedGame = (await getGame(gameId))!;
		const totals = getTotalScores(updatedGame);
		const winnerParticipantId = Object.entries(totals).sort((a, b) => a[1] - b[1])[0][0];
		await db.update(games).set({ winnerParticipantId }).where(eq(games.id, gameId));
	}

	return (await getGame(gameId))!;
}

export async function finishGame(gameId: string) {
	const game = await getGame(gameId);
	if (!game) throw new Error('Spiel wurde nicht gefunden.');
	if (game.rounds.length === 0) {
		throw new Error('Ein Spiel ohne Runden kann nicht beendet werden.');
	}

	const totals = getTotalScores(game);
	const winnerParticipantId = Object.entries(totals).sort((a, b) => a[1] - b[1])[0][0];

	await db
		.update(games)
		.set({ status: 'finished', finishedAt: new Date(), winnerParticipantId })
		.where(eq(games.id, gameId));

	return (await getGame(gameId))!;
}

export async function deleteGame(gameId: string) {
	await db.delete(games).where(eq(games.id, gameId));
}

export async function setParticipantPaid(participantId: string, isPaid: boolean) {
	await db.update(gameParticipants).set({ isPaid }).where(eq(gameParticipants.id, participantId));
}

export async function getParticipantsByIds(ids: string[]) {
	if (ids.length === 0) return [];
	return db.query.gameParticipants.findMany({ where: inArray(gameParticipants.id, ids) });
}
