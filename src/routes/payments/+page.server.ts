import { getPaymentEntries, settlePlayer, summarizePayments } from '#lib/server/payments.js';
import { setParticipantPaid } from '#lib/server/games.js';
import { formString } from '#lib/server/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const entries = getPaymentEntries();
	return { entries, summaries: summarizePayments(entries) };
};

export const actions: Actions = {
	setPaid: async ({ request }) => {
		const data = await request.formData();
		setParticipantPaid(formString(data.get('participantId')), data.get('isPaid') === 'true');
	},

	settle: async ({ request }) => {
		const data = await request.formData();
		settlePlayer(formString(data.get('playerId')));
	}
};
