import { getFinishedGames } from '#lib/server/games.js';
import { getPlayerStatistics } from '#lib/server/statistics.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	stats: getPlayerStatistics(),
	totalGamesPlayed: getFinishedGames().length
});
