<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function formatCents(cents: number): string {
		return (cents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
	}

	const winner = $derived(data.ranking[0]);
</script>

<h1 class="page-title">Ergebnis</h1>

<div class="alert alert-success">
	🏆 {winner.player.name} gewinnt mit {data.totals[winner.id]} Punkten!
</div>

<div class="card">
	<h2 class="card-title">Rangliste</h2>
	{#each data.ranking as participant, i (participant.id)}
		<div class="rank-row">
			<div class="rank-number">{i + 1}</div>
			<div class="rank-name">{participant.player.name}</div>
			<div class="rank-value">{data.totals[participant.id]} Pkt.</div>
		</div>
	{/each}
</div>

<div class="card">
	<h2 class="card-title">Spiel-Statistik</h2>
	<div class="stat-grid">
		<div class="stat-tile">
			<div class="stat-tile-label">Runden gespielt</div>
			<div class="stat-tile-value">{data.stats.roundsPlayed}</div>
		</div>
		<div class="stat-tile">
			<div class="stat-tile-label">Höchste Rundenpunktzahl</div>
			<div class="stat-tile-value">
				{data.stats.highestSingleRoundScore} ({data.stats.highestSingleRoundPlayerName})
			</div>
		</div>
		<div class="stat-tile">
			<div class="stat-tile-label">Ø Punkte / Runde</div>
			<div class="stat-tile-value">{data.stats.averagePointsPerRound.toFixed(1)}</div>
		</div>
		<div class="stat-tile">
			<div class="stat-tile-label">Vorsprung auf Platz 2</div>
			<div class="stat-tile-value">{data.stats.pointGapToSecond} Pkt.</div>
		</div>
	</div>
</div>

{#if data.money}
	<div class="card">
		<h2 class="card-title">Wer zahlt wie viel</h2>
		{#each data.money as entry (entry.participantId)}
			<div class="payment-row">
				<div class="payment-row-info">
					<div class="list-item-title">{entry.playerName}</div>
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

<div class="btn-row">
	<a class="btn btn-secondary" href={resolve('/history')}>Zum Verlauf</a>
	<a class="btn btn-secondary" href={resolve('/games/new')}>Neues Spiel</a>
</div>
