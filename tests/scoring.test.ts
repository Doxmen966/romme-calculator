import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCumulativeScoresByRound, getDealer, getStandings } from '../src/lib/scoring.ts';

const game = (...rounds: Record<string, number>[]) => ({
	participants: Object.keys(rounds[0]).map((id) => ({ id })),
	rounds: rounds.map((points, i) => ({
		roundNumber: i + 1,
		scores: Object.entries(points).map(([gameParticipantId, value]) => ({
			gameParticipantId,
			points: value
		}))
	}))
});

test('niedrigste Punktzahl gewinnt, Gleichstand teilt sich den Platz', () => {
	assert.deepEqual(getStandings(game({ a: 10, b: 0, c: 5 }, { a: 0, b: 10, c: 20 })), [
		{ participantId: 'a', total: 10, rank: 1 },
		{ participantId: 'b', total: 10, rank: 1 },
		{ participantId: 'c', total: 25, rank: 3 }
	]);
});

test('Punkteverlauf summiert Runde für Runde', () => {
	const result = getCumulativeScoresByRound(game({ a: 1, b: 2 }, { a: 3, b: 4 }));
	assert.deepEqual(
		result.map((r) => r.cumulativeByParticipant),
		[
			{ a: 1, b: 2 },
			{ a: 4, b: 6 }
		]
	);
});

test('Geber rotiert', () => {
	assert.deepEqual(
		[1, 2, 3, 4].map((round) => getDealer(['a', 'b', 'c'], round)),
		['a', 'b', 'c', 'a']
	);
});
