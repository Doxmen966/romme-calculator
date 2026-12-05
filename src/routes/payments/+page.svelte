<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function formatCents(cents: number): string {
		return (cents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
	}
</script>

<h1 class="page-title">Zahlungen</h1>

{#if data.entries.length === 0}
	<div class="empty-state">
		Noch keine Spiele mit Geld-Tracking. Beim Start eines neuen Spiels kannst du einen Cent-Betrag
		pro Punkt angeben, einen Standardwert kannst du unter <a href={resolve('/settings')}>
			Einstellungen
		</a>
		festlegen.
	</div>
{:else}
	<div class="card">
		<h2 class="card-title">Übersicht pro Spieler</h2>
		{#each data.summaries as summary (summary.playerId)}
			<div class="payment-row">
				<div class="payment-row-info">
					<div class="list-item-title">{summary.playerName}</div>
					<div class="muted">Gesamt: {formatCents(summary.totalAmountCents)}</div>
				</div>
				<div
					class="payment-amount"
					class:unpaid={summary.outstandingAmountCents > 0}
					class:paid={summary.outstandingAmountCents === 0}
				>
					{summary.outstandingAmountCents > 0
						? `${formatCents(summary.outstandingAmountCents)} offen`
						: 'beglichen'}
				</div>
			</div>
		{/each}
	</div>

	<div class="card">
		<h2 class="card-title">Alle Zahlungen</h2>
		{#each data.entries as entry (entry.participantId)}
			<div class="payment-row">
				<div class="payment-row-info">
					<div class="list-item-title">
						<a href={resolve('/games/[id]/results', { id: entry.gameId })}>{entry.playerName}</a>
					</div>
					<div class="muted">
						{new Date(entry.gameDate).toLocaleDateString('de-DE', {
							day: '2-digit',
							month: '2-digit',
							year: 'numeric'
						})}
						&middot; {entry.points} Pkt. &times; {entry.centsPerPoint}ct
					</div>
				</div>
				<div class="payment-amount" class:unpaid={!entry.isPaid} class:paid={entry.isPaid}>
					{formatCents(entry.amountCents)}
				</div>
				<form method="POST" action="?/setPaid" use:enhance>
					<input type="hidden" name="participantId" value={entry.participantId} />
					<input type="hidden" name="isPaid" value={(!entry.isPaid).toString()} />
					<input
						type="checkbox"
						class="payment-checkbox"
						checked={entry.isPaid}
						onchange={(e) => e.currentTarget.form?.requestSubmit()}
						aria-label="Bezahlt"
					/>
				</form>
			</div>
		{/each}
	</div>
{/if}
