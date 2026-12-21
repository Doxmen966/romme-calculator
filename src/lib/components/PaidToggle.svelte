<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatCents } from '#lib/format.js';

	let {
		entry
	}: {
		entry: { participantId: string; playerName: string; amountCents: number; isPaid: boolean };
	} = $props();
</script>

<form method="POST" action="?/setPaid" use:enhance>
	<input type="hidden" name="participantId" value={entry.participantId} />
	<input type="hidden" name="isPaid" value={String(!entry.isPaid)} />
	<button
		class="paid-toggle"
		class:paid={entry.isPaid}
		aria-pressed={entry.isPaid}
		aria-label="{entry.playerName}: {formatCents(entry.amountCents)} bezahlt"
	>
		<strong>{formatCents(entry.amountCents)}</strong>
		<span>{entry.isPaid ? '✓ bezahlt' : 'offen'}</span>
	</button>
</form>
