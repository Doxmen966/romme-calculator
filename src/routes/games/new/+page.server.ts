import { fail, redirect } from '@sveltejs/kit';
import { getActivePlayers } from '#lib/server/players.js';
import { createGame, MAX_PLAYERS, MIN_PLAYERS } from '#lib/server/games.js';
import { getDefaultCentsPerPoint } from '#lib/server/settings.js';
import { formString } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	return {
		players: await getActivePlayers(),
		defaultCentsPerPoint: await getDefaultCentsPerPoint(),
		minPlayers: MIN_PLAYERS,
		maxPlayers: MAX_PLAYERS
	};
};

export const actions: Actions = {
	create: async ({ request }) => {
		const data = await request.formData();
		const playerIdsRaw = formString(data.get('playerIds'));
		const playerIds = playerIdsRaw.split(',').filter(Boolean);

		const centsRaw = formString(data.get('centsPerPoint')).trim().replace(',', '.');
		let centsPerPoint: number | null = null;
		if (centsRaw !== '') {
			const value = Number(centsRaw);
			if (!Number.isFinite(value) || value < 0) {
				return fail(400, { error: 'Bitte einen gültigen, nicht-negativen Cent-Betrag eingeben.' });
			}
			centsPerPoint = value;
		}

		let game;
		try {
			game = await createGame(playerIds, centsPerPoint);
		} catch (err) {
			return fail(400, { error: (err as Error).message });
		}

		redirect(303, `/games/${game.id}`);
	}
};
