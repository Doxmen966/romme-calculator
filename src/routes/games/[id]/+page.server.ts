import { error, redirect } from '@sveltejs/kit';
import {
	addRound,
	deleteGame,
	deleteLastRound,
	finishGame,
	getGame,
	getNextRoundNumber,
	updateRound
} from '#lib/server/games.js';
import { attempt, formString, parsePoints } from '#lib/server/form.js';
import { getDealer, getStandings } from '#lib/scoring.js';
import type { Actions, PageServerLoad } from './$types';

function loadGame(id: string) {
	const game = getGame(id);
	if (!game) error(404, 'Spiel wurde nicht gefunden.');
	return game;
}

export const load: PageServerLoad = ({ params }) => {
	const game = loadGame(params.id);
	if (game.status === 'finished') redirect(307, `/games/${params.id}/results`);

	const nextRoundNumber = getNextRoundNumber(game);
	return {
		game,
		nextRoundNumber,
		nextDealer: getDealer(game.participants, nextRoundNumber),
		standings: getStandings(game)
	};
};

export const actions: Actions = {
	addRound: async ({ request, params }) => {
		const { participants } = loadGame(params.id);
		const data = await request.formData();
		return attempt(() =>
			addRound(params.id, Number(data.get('roundNumber')), parsePoints(data, participants))
		);
	},

	updateRound: async ({ request, params }) => {
		const { participants } = loadGame(params.id);
		const data = await request.formData();
		return attempt(() =>
			updateRound(params.id, formString(data.get('roundId')), parsePoints(data, participants))
		);
	},

	deleteLastRound: async ({ request, params }) => {
		const data = await request.formData();
		return attempt(() => deleteLastRound(params.id, formString(data.get('roundId'))));
	},

	finish: ({ params }) => {
		const failure = attempt(() => finishGame(params.id));
		if (failure) return failure;
		redirect(303, `/games/${params.id}/results`);
	},

	discard: ({ params }) => {
		deleteGame(params.id);
		redirect(303, '/');
	}
};
