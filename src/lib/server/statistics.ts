import { getFinishedGames } from './games';
import { getStandings } from '#lib/scoring.js';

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

function average(values: number[]): number {
	return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
}

export function getPlayerStatistics(): PlayerStatistics[] {
	const byPlayer = new Map<
		string,
		{ name: string; totals: number[]; ranks: number[]; roundScores: number[] }
	>();

	for (const game of getFinishedGames()) {
		for (const { participantId, total, rank } of getStandings(game)) {
			const { player } = game.participants.find((p) => p.id === participantId)!;
			const entry = byPlayer.get(player.id) ?? {
				name: player.name,
				totals: [],
				ranks: [],
				roundScores: []
			};
			entry.totals.push(total);
			entry.ranks.push(rank);
			for (const round of game.rounds) {
				const score = round.scores.find((s) => s.gameParticipantId === participantId);
				if (score) entry.roundScores.push(score.points);
			}
			byPlayer.set(player.id, entry);
		}
	}

	return [...byPlayer]
		.map(([playerId, { name, totals, ranks, roundScores }]) => {
			// Bei Gleichstand auf Platz 1 zählt das Spiel für alle Erstplatzierten als Sieg.
			const wins = ranks.filter((rank) => rank === 1).length;
			return {
				playerId,
				playerName: name,
				gamesPlayed: totals.length,
				wins,
				winRate: wins / totals.length,
				roundsPlayed: roundScores.length,
				averagePointsPerRound: average(roundScores),
				highestSingleRoundScore: Math.max(0, ...roundScores),
				averagePointsPerGame: average(totals),
				averageFinishPosition: average(ranks)
			};
		})
		.sort((a, b) => b.wins - a.wins || a.averagePointsPerRound - b.averagePointsPerRound);
}

/**
 * Teilt die Runden jedes beendeten Spiels eines Spielers proportional in 8 Achtel ein und
 * aggregiert Ø Punkte sowie Rundensieg-Wahrscheinlichkeit je Achtel über alle Spiele hinweg.
 */
export function getRoundBucketsForPlayer(playerId: string): RoundBucketStat[] {
	const finishedGames = getFinishedGames();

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
