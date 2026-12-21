/** Reine Punkte-Logik ohne Datenbank- oder Framework-Abhängigkeiten (dadurch direkt testbar). */

export interface ScoredGame {
	participants: { id: string }[];
	rounds: { roundNumber: number; scores: { gameParticipantId: string; points: number }[] }[];
}

export interface Standing {
	participantId: string;
	total: number;
	/** Platzierung mit geteilten Plätzen: 1, 1, 3, … */
	rank: number;
}

export function getTotalScores(game: ScoredGame): Record<string, number> {
	const totals: Record<string, number> = {};
	for (const p of game.participants) totals[p.id] = 0;
	for (const round of game.rounds) {
		for (const score of round.scores) {
			totals[score.gameParticipantId] = (totals[score.gameParticipantId] ?? 0) + score.points;
		}
	}
	return totals;
}

/** Rangliste, beste (niedrigste) Punktzahl zuerst. Bei Gleichstand wird der Platz geteilt. */
export function getStandings(game: ScoredGame): Standing[] {
	const totals = getTotalScores(game);
	const all = Object.values(totals);
	return game.participants
		.map(({ id }) => ({
			participantId: id,
			total: totals[id],
			rank: 1 + all.filter((other) => other < totals[id]).length
		}))
		.sort((a, b) => a.total - b.total);
}

export interface RoundCumulative {
	roundNumber: number;
	cumulativeByParticipant: Record<string, number>;
}

export function getCumulativeScoresByRound(game: ScoredGame): RoundCumulative[] {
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

/** Wer in Runde `roundNumber` (1-basiert) gibt; `ordered` ist nach Geber-Reihenfolge sortiert. */
export function getDealer<T>(ordered: T[], roundNumber: number): T {
	return ordered[(roundNumber - 1) % ordered.length];
}
