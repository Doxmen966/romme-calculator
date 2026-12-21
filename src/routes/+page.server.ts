import { getFinishedGames, getInProgressGames, getNextRoundNumber } from '#lib/server/games.js';
import { getStandings } from '#lib/scoring.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const summarize = (game: ReturnType<typeof getFinishedGames>[number]) => ({
		id: game.id,
		date: game.finishedAt ?? game.startedAt,
		roundNumber: getNextRoundNumber(game),
		standings: getStandings(game).map((s) => ({
			...s,
			name: game.participants.find((p) => p.id === s.participantId)!.player.name
		}))
	});

	return {
		activeGames: getInProgressGames().map(summarize),
		recentGames: getFinishedGames().slice(0, 3).map(summarize)
	};
};
