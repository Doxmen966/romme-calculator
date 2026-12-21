import { redirect } from '@sveltejs/kit';
import { createPlayer, getActivePlayers } from '#lib/server/players.js';
import { createGame, getGame, MAX_PLAYERS, MIN_PLAYERS } from '#lib/server/games.js';
import { getDefaultCentsPerPoint } from '#lib/server/settings.js';
import { attempt, formString, parseCents } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const players = getActivePlayers();
	const previous = getGame(url.searchParams.get('revanche') ?? '');

	return {
		players,
		// Revanche: gleiche Runde und gleicher Einsatz
		preselected: (previous?.participants ?? [])
			.map((p) => p.playerId)
			.filter((id) => players.some((p) => p.id === id)),
		centsPerPoint: previous ? previous.centsPerPoint : getDefaultCentsPerPoint(),
		minPlayers: MIN_PLAYERS,
		maxPlayers: MAX_PLAYERS
	};
};

export const actions: Actions = {
	create: async ({ request }) => {
		const data = await request.formData();
		const playerIds = formString(data.get('playerIds')).split(',').filter(Boolean);

		let gameId = '';
		const failure = attempt(() => {
			gameId = createGame(playerIds, parseCents(data.get('centsPerPoint')));
		});
		if (failure) return failure;
		redirect(303, `/games/${gameId}`);
	},

	addPlayer: async ({ request }) => {
		const data = await request.formData();
		let createdId = '';
		const failure = attempt(() => {
			createdId = createPlayer(formString(data.get('name'))).id;
		});
		return failure ?? { createdId };
	}
};
