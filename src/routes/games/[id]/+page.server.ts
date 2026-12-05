import { error, fail, redirect } from '@sveltejs/kit';
import {
	addRound,
	finishGame,
	getCumulativeScoresByRound,
	getCurrentDealer,
	getCycleLength,
	getDealerForRoundNumber,
	getGame,
	getTotalScores,
	updateRound
} from '#lib/server/games.js';
import { formString } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const game = await getGame(params.id);
	if (!game) error(404, 'Spiel wurde nicht gefunden.');
	if (game.status === 'finished') redirect(307, `/games/${params.id}/results`);

	const dealerByRound: Record<number, string> = {};
	for (let r = 1; r <= game.rounds.length + 1; r++) {
		dealerByRound[r] = getDealerForRoundNumber(game, r).id;
	}

	return {
		game,
		totals: getTotalScores(game),
		cycleLength: getCycleLength(game),
		nextDealerId: getCurrentDealer(game).id,
		cumulative: getCumulativeScoresByRound(game),
		dealerByRound
	};
};

function parsePoints(data: FormData, participantIds: string[]): Record<string, number> {
	const points: Record<string, number> = {};
	for (const id of participantIds) {
		const raw = formString(data.get(`points_${id}`)).trim();
		points[id] = raw === '' ? 0 : Number(raw);
	}
	return points;
}

export const actions: Actions = {
	addRound: async ({ request, params }) => {
		const game = await getGame(params.id);
		if (!game) error(404, 'Spiel wurde nicht gefunden.');

		const data = await request.formData();
		const points = parsePoints(
			data,
			game.participants.map((p) => p.id)
		);

		try {
			await addRound(params.id, points);
		} catch (err) {
			return fail(400, { error: (err as Error).message });
		}
	},

	updateRound: async ({ request, params }) => {
		const game = await getGame(params.id);
		if (!game) error(404, 'Spiel wurde nicht gefunden.');

		const data = await request.formData();
		const roundId = formString(data.get('roundId'));
		const points = parsePoints(
			data,
			game.participants.map((p) => p.id)
		);

		try {
			await updateRound(params.id, roundId, points);
		} catch (err) {
			return fail(400, { error: (err as Error).message });
		}
	},

	finish: async ({ params }) => {
		try {
			await finishGame(params.id);
		} catch (err) {
			return fail(400, { error: (err as Error).message });
		}
		redirect(303, `/games/${params.id}/results`);
	}
};
