import { fail } from '@sveltejs/kit';
import { createPlayer, getActivePlayers, removePlayer, renamePlayer } from '#lib/server/players.js';
import { formString } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	return { players: await getActivePlayers() };
};

export const actions: Actions = {
	create: async ({ request }) => {
		const data = await request.formData();
		const name = formString(data.get('name'));

		try {
			await createPlayer(name);
		} catch (err) {
			return fail(400, { error: (err as Error).message, name });
		}
	},

	rename: async ({ request }) => {
		const data = await request.formData();
		const playerId = formString(data.get('playerId'));
		const name = formString(data.get('name'));

		try {
			await renamePlayer(playerId, name);
		} catch (err) {
			return fail(400, { error: (err as Error).message });
		}
	},

	remove: async ({ request }) => {
		const data = await request.formData();
		const playerId = formString(data.get('playerId'));
		await removePlayer(playerId);
	}
};
