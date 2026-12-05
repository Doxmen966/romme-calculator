import { error, fail, redirect } from '@sveltejs/kit';
import { getGame, getTotalScores, setParticipantPaid } from '#lib/server/games.js';
import { formString } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const game = await getGame(params.id);
	if (!game) error(404, 'Spiel wurde nicht gefunden.');
	if (game.status !== 'finished') redirect(307, `/games/${params.id}`);

	const totals = getTotalScores(game);
	const ranking = [...game.participants].sort((a, b) => totals[a.id] - totals[b.id]);

	const allScores = game.rounds.flatMap((r) => r.scores);
	const highest = allScores.reduce(
		(best, s) => (s.points > (best?.points ?? -Infinity) ? s : best),
		null as (typeof allScores)[number] | null
	);
	const highestPlayerName = highest
		? (game.participants.find((p) => p.id === highest.gameParticipantId)?.player.name ?? '?')
		: null;

	const averagePointsPerRound =
		allScores.length === 0 ? 0 : allScores.reduce((a, b) => a + b.points, 0) / allScores.length;
	const pointGapToSecond = ranking.length >= 2 ? totals[ranking[1].id] - totals[ranking[0].id] : 0;

	const money =
		game.centsPerPoint == null
			? null
			: ranking.map((p) => ({
					participantId: p.id,
					playerName: p.player.name,
					amountCents: Math.round(totals[p.id] * game.centsPerPoint!),
					isPaid: p.isPaid
				}));

	return {
		game,
		totals,
		ranking,
		stats: {
			roundsPlayed: game.rounds.length,
			highestSingleRoundScore: highest?.points ?? 0,
			highestSingleRoundPlayerName: highestPlayerName,
			averagePointsPerRound,
			pointGapToSecond
		},
		money
	};
};

export const actions: Actions = {
	setPaid: async ({ request }) => {
		const data = await request.formData();
		const participantId = formString(data.get('participantId'));
		const isPaid = data.get('isPaid') === 'true';

		try {
			await setParticipantPaid(participantId, isPaid);
		} catch (err) {
			return fail(400, { error: (err as Error).message });
		}
	}
};
