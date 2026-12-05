import { getFinishedGames } from '#lib/server/games.js';
import { getPlayerStatistics } from '#lib/server/statistics.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const [stats, finishedGames] = await Promise.all([getPlayerStatistics(), getFinishedGames()]);
	return { stats, totalGamesPlayed: finishedGames.length };
};
