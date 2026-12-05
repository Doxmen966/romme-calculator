import { db } from './db';
import { games } from './db/schema';
import { eq } from 'drizzle-orm';

export interface PlayerStatistics {
	playerId: string;
	playerName: string;
	gamesPlayed: number;
	wins: number;
	winRate: number;
	roundsPlayed: number;
	averagePointsPerRound: number;
	highestSingleRoundScore: number;
	averagePointsPerGame: number;
	/** Mittlere Platzierung am Spielende (1 = immer gewonnen, höher = schlechter). */
	averageFinishPosition: number;
}

export interface RoundBucketStat {
	bucketIndex: number;
	averagePoints: number;
	roundWinProbability: number | null;
	sampleSize: number;
}

const BUCKET_COUNT = 8;

async function loadFinishedGamesWithScores() {
	return db.query.games.findMany({
		where: eq(games.status, 'finished'),
		with: {
			participants: true,
			rounds: { with: { scores: true } }
		}
	});
}

function average(values: number[]): number {
	return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
}

export async function getPlayerStatistics(): Promise<PlayerStatistics[]> {
	const allPlayers = await db.query.players.findMany();
	const finishedGames = await loadFinishedGamesWithScores();

	const result: PlayerStatistics[] = [];

	for (const player of allPlayers) {
		const entries = finishedGames.flatMap((game) =>
			game.participants
				.filter((p) => p.playerId === player.id)
				.map((participant) => ({ game, participant }))
		);

		if (entries.length === 0) continue;

		const wins = entries.filter(
			({ game, participant }) => game.winnerParticipantId === participant.id
		).length;

		const allRoundScores: number[] = [];
		const gameTotals: number[] = [];
		const finishPositions: number[] = [];

		for (const { game, participant } of entries) {
			const totals: Record<string, number> = {};
			for (const p of game.participants) totals[p.id] = 0;
			for (const round of game.rounds) {
				for (const score of round.scores) {
					totals[score.gameParticipantId] = (totals[score.gameParticipantId] ?? 0) + score.points;
				}
			}

			const ranked = Object.entries(totals).sort((a, b) => a[1] - b[1]);
			finishPositions.push(ranked.findIndex(([id]) => id === participant.id) + 1);
			gameTotals.push(totals[participant.id] ?? 0);

			for (const round of game.rounds) {
				const score = round.scores.find((s) => s.gameParticipantId === participant.id);
				if (score) allRoundScores.push(score.points);
			}
		}

		result.push({
			playerId: player.id,
			playerName: player.name,
			gamesPlayed: entries.length,
			wins,
			winRate: entries.length === 0 ? 0 : wins / entries.length,
			roundsPlayed: allRoundScores.length,
			averagePointsPerRound: average(allRoundScores),
			highestSingleRoundScore: allRoundScores.length === 0 ? 0 : Math.max(...allRoundScores),
			averagePointsPerGame: average(gameTotals),
			averageFinishPosition: average(finishPositions)
		});
	}

	return result.sort(
		(a, b) => b.wins - a.wins || a.averagePointsPerRound - b.averagePointsPerRound
	);
}

/**
 * Teilt die Runden jedes beendeten Spiels eines Spielers proportional in 8 Achtel ein und
 * aggregiert Ø Punkte sowie Rundensieg-Wahrscheinlichkeit je Achtel über alle Spiele hinweg.
 */
export async function getRoundBucketsForPlayer(playerId: string): Promise<RoundBucketStat[]> {
	const finishedGames = await loadFinishedGamesWithScores();

	const pointsByBucket: number[][] = Array.from({ length: BUCKET_COUNT }, () => []);
	const winsByBucket: number[] = new Array<number>(BUCKET_COUNT).fill(0);
	const samplesByBucket: number[] = new Array<number>(BUCKET_COUNT).fill(0);

	for (const game of finishedGames) {
		const participant = game.participants.find((p) => p.playerId === playerId);
		if (!participant) continue;

		const roundCount = game.rounds.length;
		if (roundCount === 0) continue;

		for (const round of game.rounds) {
			const myScore = round.scores.find((s) => s.gameParticipantId === participant.id);
			if (!myScore) continue;

			const bucket =
				Math.min(
					BUCKET_COUNT,
					Math.max(1, Math.ceil((round.roundNumber / roundCount) * BUCKET_COUNT))
				) - 1;

			pointsByBucket[bucket].push(myScore.points);
			samplesByBucket[bucket]++;

			const minPointsThisRound = Math.min(...round.scores.map((s) => s.points));
			if (myScore.points === minPointsThisRound) winsByBucket[bucket]++;
		}
	}

	return Array.from({ length: BUCKET_COUNT }, (_, i) => ({
		bucketIndex: i + 1,
		averagePoints: average(pointsByBucket[i]),
		roundWinProbability: samplesByBucket[i] === 0 ? null : winsByBucket[i] / samplesByBucket[i],
		sampleSize: samplesByBucket[i]
	}));
}
