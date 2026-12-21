import { deleteGame, getFinishedGames } from '#lib/server/games.js';
import { formString } from '#lib/server/form.js';
import { getStandings } from '#lib/scoring.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	games: getFinishedGames().map((game) => {
		const names = new Map(game.participants.map((p) => [p.id, p.player.name]));
		return {
			id: game.id,
			date: game.finishedAt ?? game.startedAt,
			rounds: game.rounds.length,
			standings: getStandings(game).map((s) => ({ ...s, name: names.get(s.participantId)! }))
		};
	})
});

export const actions: Actions = {
	remove: async ({ request }) => {
		const data = await request.formData();
		deleteGame(formString(data.get('gameId')));
	}
};
