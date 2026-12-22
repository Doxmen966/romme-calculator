import { fail } from '@sveltejs/kit';
import { importBackup } from '#lib/server/backup.js';
import { getDefaultCentsPerPoint, setDefaultCentsPerPoint } from '#lib/server/settings.js';
import { attempt, parseCents } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ defaultCentsPerPoint: getDefaultCentsPerPoint() });

export const actions: Actions = {
	save: async ({ request }) => {
		const data = await request.formData();
		const failure = attempt(() =>
			setDefaultCentsPerPoint(parseCents(data.get('defaultCentsPerPoint')))
		);
		return failure ?? { message: 'Gespeichert.' };
	},

	import: async ({ request }) => {
		const file = (await request.formData()).get('file');
		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { error: 'Bitte eine Datei auswählen.' });
		}
		try {
			const result = await importBackup(new Uint8Array(await file.arrayBuffer()));
			const skipped = result.skippedGames
				? ` ${result.skippedGames} Spiele waren schon vorhanden.`
				: '';
			return {
				message: `${result.games} Spiele und ${result.players} neue Spieler importiert.${skipped}`
			};
		} catch (err) {
			return fail(400, { error: (err as Error).message });
		}
	}
};
