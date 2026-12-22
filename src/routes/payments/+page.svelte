<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import PaidToggle from '#lib/components/PaidToggle.svelte';
	import { confirmFirst } from '#lib/confirm.js';
	import { formatCents, formatDate } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Kasse · Rommé</title></svelte:head>

<h1 class="page-title">Kasse</h1>

{#if data.entries.length === 0}
	<div class="empty-state">
		Noch keine Spiele mit Geld. Den Betrag pro Punkt gibst du beim Start eines Spiels an, einen
		Standardwert in den <a href={resolve('/settings')}>Einstellungen</a>.
	</div>
{:else}
	<section class="card">
		<h2 class="card-title">Offene Beträge</h2>
		{#each data.summaries as s (s.playerId)}
			<div class="list-item">
				<span class="grow">
					<strong>{s.playerName}</strong>
					<span class="muted block">
						{s.outstandingAmountCents > 0
							? `${formatCents(s.outstandingAmountCents)} offen`
							: 'alles bezahlt'} · {formatCents(s.totalAmountCents)} gesamt
					</span>
				</span>
				{#if s.outstandingAmountCents > 0}
					<form
						method="POST"
						action="?/settle"
						use:enhance={confirmFirst(
							`Alle offenen Beträge von ${s.playerName} (${formatCents(s.outstandingAmountCents)}) als bezahlt markieren?`
						)}
					>
						<input type="hidden" name="playerId" value={s.playerId} />
						<button class="btn btn-secondary btn-sm">Alles bezahlt</button>
					</form>
				{/if}
			</div>
		{/each}
	</section>

	<section class="card">
		<h2 class="card-title">Alle Spiele</h2>
		{#each data.entries as entry (entry.participantId)}
			<div class="list-item">
				<a class="grow" href={resolve('/games/[id]/results', { id: entry.gameId })}>
					<strong>{entry.playerName}</strong>
					<span class="muted block">
						{formatDate(entry.gameDate)} · {entry.points} × {entry.centsPerPoint.toLocaleString(
							'de-DE'
						)} ct
					</span>
				</a>
				<PaidToggle {entry} />
			</div>
		{/each}
	</section>
{/if}
