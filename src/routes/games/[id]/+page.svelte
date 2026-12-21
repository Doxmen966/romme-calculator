<script lang="ts">
	import { enhance } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import CumulativeScoreChart from '#lib/components/charts/CumulativeScoreChart.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Scoreboard from '#lib/components/Scoreboard.svelte';
	import { confirmFirst } from '#lib/confirm.js';
	import { getCumulativeScoresByRound } from '#lib/scoring.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const REFRESH_MS = 10_000;

	let points: Record<string, number | null | undefined> = $state({});
	let editing = $state(false);
	let saving = $state(false);

	const lastRound = $derived(data.game.rounds.at(-1));
	const standingOf = $derived(new Map(data.standings.map((s) => [s.participantId, s])));
	const hasInput = $derived(Object.values(points).some((p) => typeof p === 'number'));

	// Mitspieler können auf ihrem eigenen Handy zusehen: Stand regelmäßig und beim Zurückkehren
	// zur App aktualisieren, aber nicht mitten in einer Korrektur.
	$effect(() => {
		const refresh = () => {
			if (document.visibilityState === 'visible' && !editing && !saving) void refreshAll();
		};
		const timer = setInterval(refresh, REFRESH_MS);
		document.addEventListener('visibilitychange', refresh);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', refresh);
		};
	});
</script>

<svelte:head><title>Runde {data.nextRoundNumber} · Rommé</title></svelte:head>

{#if form?.error}
	<div class="alert alert-danger" role="alert">{form.error}</div>
{/if}

<section class="card">
	<div class="card-head">
		<h1 class="page-title">Runde {data.nextRoundNumber}</h1>
		<span class="badge">{data.nextDealer.player.name} gibt</span>
	</div>

	<form
		method="POST"
		action="?/addRound"
		use:enhance={() => {
			saving = true;
			return async ({ result, update }) => {
				await update({ reset: false });
				saving = false;
				if (result.type === 'success') points = {};
			};
		}}
	>
		<input type="hidden" name="roundNumber" value={data.nextRoundNumber} />
		{#each data.game.participants as p (p.id)}
			{@const standing = standingOf.get(p.id)!}
			{@const added = points[p.id]}
			<div class="entry-row">
				<label for="points_{p.id}" class="grow">
					<strong>{p.player.name}</strong>
					<span class="muted block">
						{#if added}
							{standing.total} → <b>{standing.total + added}</b>
						{:else}
							{standing.total} Punkte{standing.rank === 1 && lastRound ? ' · führt' : ''}
						{/if}
					</span>
				</label>
				<button
					type="button"
					class="zero-btn"
					class:selected={added === 0}
					aria-label="{p.player.name}: 0 Punkte"
					onclick={() => (points[p.id] = 0)}
				>
					0
				</button>
				<input
					id="points_{p.id}"
					name="points_{p.id}"
					type="number"
					inputmode="numeric"
					step="1"
					class="form-control score-input"
					placeholder="–"
					autocomplete="off"
					bind:value={points[p.id]}
					onfocus={(e) => e.currentTarget.select()}
				/>
			</div>
		{/each}
		<button class="btn btn-primary" disabled={!hasInput || saving}>Runde speichern</button>
		<p class="form-hint">Leere Felder zählen als 0 Punkte.</p>
	</form>
</section>

{#if lastRound}
	<section class="card">
		<h2 class="card-title">Punktestand</h2>
		<Scoreboard game={data.game} bind:editing />
		<form
			method="POST"
			action="?/deleteLastRound"
			use:enhance={confirmFirst(`Runde ${lastRound.roundNumber} löschen?`)}
		>
			<input type="hidden" name="roundId" value={lastRound.id} />
			<button class="btn btn-text btn-sm">
				<Icon name="undo" size={16} /> Letzte Runde löschen
			</button>
		</form>
	</section>
{/if}

{#if data.game.rounds.length >= 2}
	<section class="card">
		<h2 class="card-title">Punkteverlauf</h2>
		<CumulativeScoreChart
			participants={data.game.participants}
			data={getCumulativeScoresByRound(data.game)}
		/>
	</section>
{/if}

{#if lastRound}
	<form
		method="POST"
		action="?/finish"
		use:enhance={confirmFirst('Spiel beenden und Ergebnis anzeigen?')}
	>
		<button class="btn btn-secondary">Spiel beenden</button>
	</form>
{/if}
<form
	method="POST"
	action="?/discard"
	use:enhance={confirmFirst('Dieses Spiel mit allen Runden löschen? Das geht nicht rückgängig.')}
>
	<button class="btn btn-danger">Spiel verwerfen</button>
</form>
