import { fail } from '@sveltejs/kit';
import { getDefaultCentsPerPoint, setDefaultCentsPerPoint } from '#lib/server/settings.js';
import { formString } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	return { defaultCentsPerPoint: await getDefaultCentsPerPoint() };
};

export const actions: Actions = {
	save: async ({ request }) => {
		const data = await request.formData();
		const raw = formString(data.get('defaultCentsPerPoint')).trim().replace(',', '.');

		if (raw === '') {
			await setDefaultCentsPerPoint(null);
			return;
		}

		const value = Number(raw);
		if (!Number.isFinite(value) || value < 0) {
			return fail(400, { error: 'Bitte einen gültigen, nicht-negativen Betrag eingeben.' });
		}

		await setDefaultCentsPerPoint(value);
	}
};
