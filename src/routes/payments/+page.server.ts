import { fail } from '@sveltejs/kit';
import { getPaymentEntries, getPlayerPaymentSummaries } from '#lib/server/payments.js';
import { setParticipantPaid } from '#lib/server/games.js';
import { formString } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const [summaries, entries] = await Promise.all([
		getPlayerPaymentSummaries(),
		getPaymentEntries()
	]);
	return { summaries, entries };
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
