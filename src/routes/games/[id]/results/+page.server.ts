import { error, redirect } from '@sveltejs/kit';
import { getGame, reopenGame, setParticipantPaid, updateRound } from '#lib/server/games.js';
import { getGamePayments } from '#lib/server/payments.js';
import { attempt, formString, parsePoints } from '#lib/server/form.js';
import { getStandings } from '#lib/scoring.js';
import type { Actions, PageServerLoad } from './$types';

function loadGame(id: string) {
	const game = getGame(id);
	if (!game) error(404, 'Spiel wurde nicht gefunden.');
	return game;
}

export const load: PageServerLoad = ({ params }) => {
	const game = loadGame(params.id);
	if (game.status !== 'finished') redirect(307, `/games/${params.id}`);

	const nameOf = (participantId: string) =>
		game.participants.find((p) => p.id === participantId)!.player.name;
	const standings = getStandings(game).map((s) => ({ ...s, name: nameOf(s.participantId) }));

	const scores = game.rounds.flatMap((r) => r.scores);
	const highest = Math.max(0, ...scores.map((s) => s.points));

	return {
		game,
		standings,
		stats: {
			roundsPlayed: game.rounds.length,
			highestScore: highest,
			highestScoreNames: [
				...new Set(
					scores.filter((s) => s.points === highest).map((s) => nameOf(s.gameParticipantId))
				)
			],
			averagePoints: scores.reduce((sum, s) => sum + s.points, 0) / Math.max(1, scores.length),
			lead: (standings[1]?.total ?? 0) - standings[0].total
		},
		payments: getGamePayments(game)
	};
};

export const actions: Actions = {
	setPaid: async ({ request }) => {
		const data = await request.formData();
		setParticipantPaid(formString(data.get('participantId')), data.get('isPaid') === 'true');
	},

	updateRound: async ({ request, params }) => {
		const { participants } = loadGame(params.id);
		const data = await request.formData();
		return attempt(() =>
			updateRound(params.id, formString(data.get('roundId')), parsePoints(data, participants))
		);
	},

	reopen: ({ params }) => {
		const failure = attempt(() => reopenGame(params.id));
		if (failure) return failure;
		redirect(303, `/games/${params.id}`);
	}
};
