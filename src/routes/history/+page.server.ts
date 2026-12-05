import { fail } from '@sveltejs/kit';
import { deleteGame, getFinishedGames } from '#lib/server/games.js';
import { formString } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	return { games: await getFinishedGames() };
};

export const actions: Actions = {
	remove: async ({ request }) => {
		const data = await request.formData();
		const gameId = formString(data.get('gameId'));

		try {
			await deleteGame(gameId);
		} catch (err) {
			return fail(400, { error: (err as Error).message });
		}
	}
};
