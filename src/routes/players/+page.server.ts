import {
	createPlayer,
	getActivePlayers,
	getArchivedPlayers,
	removePlayer,
	renamePlayer,
	restorePlayer
} from '#lib/server/players.js';
import { attempt, formString } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	players: getActivePlayers(),
	archived: getArchivedPlayers()
});

export const actions: Actions = {
	create: async ({ request }) => {
		const data = await request.formData();
		return attempt(() => createPlayer(formString(data.get('name'))));
	},

	rename: async ({ request }) => {
		const data = await request.formData();
		return attempt(() =>
			renamePlayer(formString(data.get('playerId')), formString(data.get('name')))
		);
	},

	remove: async ({ request }) => {
		const data = await request.formData();
		removePlayer(formString(data.get('playerId')));
	},

	restore: async ({ request }) => {
		const data = await request.formData();
		restorePlayer(formString(data.get('playerId')));
	}
};
