<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import CumulativeScoreChart from '#lib/components/charts/CumulativeScoreChart.svelte';
	import PaidToggle from '#lib/components/PaidToggle.svelte';
	import Scoreboard from '#lib/components/Scoreboard.svelte';
	import { confirmFirst } from '#lib/confirm.js';
	import { formatDateTime, formatDecimal, joinNames } from '#lib/format.js';
	import { getCumulativeScoresByRound } from '#lib/scoring.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const winners = $derived(data.standings.filter((s) => s.rank === 1).map((s) => s.name));
</script>

<svelte:head><title>Ergebnis · Rommé</title></svelte:head>

<div class="winner">
	<span class="winner-icon" aria-hidden="true">🏆</span>
	<h1 class="page-title">
		{joinNames(winners)}
		{winners.length > 1 ? 'gewinnen gemeinsam' : 'gewinnt'}
	</h1>
	<p class="muted">
		mit {data.standings[0].total} Punkten · {formatDateTime(
			data.game.finishedAt ?? data.game.startedAt
		)}
	</p>
</div>

{#if form?.error}
	<div class="alert alert-danger" role="alert">{form.error}</div>
{/if}

<section class="card">
	<h2 class="card-title">Rangliste</h2>
	{#each data.standings as s (s.participantId)}
		<div class="rank-row">
			<span class="rank-number">{s.rank}</span>
			<span class="rank-name">{s.name}</span>
			<span class="rank-value">{s.total}</span>
		</div>
	{/each}
</section>

{#if data.payments.length > 0}
	<section class="card">
		<h2 class="card-title">Wer zahlt wie viel</h2>
		{#each data.payments as entry (entry.participantId)}
			<div class="list-item">
				<strong class="grow">{entry.playerName}</strong>
				<PaidToggle {entry} />
			</div>
		{/each}
	</section>
{/if}

<div class="stat-grid">
	<div class="stat-tile">
		<div class="stat-tile-label">Runden</div>
		<div class="stat-tile-value">{data.stats.roundsPlayed}</div>
	</div>
	<div class="stat-tile">
		<div class="stat-tile-label">Vorsprung auf Platz 2</div>
		<div class="stat-tile-value">{data.stats.lead}</div>
	</div>
	<div class="stat-tile">
		<div class="stat-tile-label">Ø Punkte pro Runde</div>
		<div class="stat-tile-value">{formatDecimal(data.stats.averagePoints)}</div>
	</div>
	<div class="stat-tile">
		<div class="stat-tile-label">Teuerste Runde</div>
		<div class="stat-tile-value">{data.stats.highestScore}</div>
		<div class="muted">{joinNames(data.stats.highestScoreNames)}</div>
	</div>
</div>

{#if data.game.rounds.length >= 2}
	<section class="card">
		<h2 class="card-title">Punkteverlauf</h2>
		<CumulativeScoreChart
			participants={data.game.participants}
			data={getCumulativeScoresByRound(data.game)}
		/>
	</section>
{/if}

<section class="card">
	<h2 class="card-title">Alle Runden</h2>
	<Scoreboard game={data.game} />
</section>

<a class="btn btn-primary" href="{resolve('/games/new')}?revanche={data.game.id}">Revanche</a>
<form
	method="POST"
	action="?/reopen"
	use:enhance={confirmFirst('Dieses Spiel wieder öffnen und weitere Runden eintragen?')}
>
	<button class="btn btn-text">Spiel fortsetzen</button>
</form>
