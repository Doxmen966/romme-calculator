<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// Vorbelegung (Revanche bzw. Einstellungen), danach frei änderbar – daher bewusst kein $derived.
	let selectedOrder: string[] = $state(untrack(() => [...data.preselected]));
	let centsPerPoint = $state(
		untrack(() => data.centsPerPoint?.toLocaleString('de-DE', { useGrouping: false }) ?? '')
	);
	let starting = $state(false);

	const isFull = $derived(selectedOrder.length >= data.maxPlayers);

	function toggle(playerId: string) {
		if (selectedOrder.includes(playerId)) {
			selectedOrder = selectedOrder.filter((id) => id !== playerId);
		} else if (!isFull) {
			selectedOrder = [...selectedOrder, playerId];
		}
	}
</script>

<svelte:head><title>Neues Spiel · Rommé</title></svelte:head>

<h1 class="page-title">Neues Spiel</h1>

{#if form && 'error' in form}
	<div class="alert alert-danger" role="alert">{form.error}</div>
{/if}

<section class="card">
	<h2 class="card-title">Wer spielt mit?</h2>
	<p class="muted">
		Tippe die Spieler in der Reihenfolge an, in der gegeben wird ({data.minPlayers} bis {data.maxPlayers}
		Spieler).
	</p>

	<div class="chip-grid">
		{#each data.players as player (player.id)}
			{@const order = selectedOrder.indexOf(player.id)}
			<button
				type="button"
				class="chip"
				class:selected={order >= 0}
				aria-pressed={order >= 0}
				disabled={isFull && order < 0}
				onclick={() => toggle(player.id)}
			>
				<span>{player.name}</span>
				{#if order >= 0}<span class="chip-order">{order + 1}</span>{/if}
			</button>
		{/each}
	</div>

	<form
		class="inline-form"
		method="POST"
		action="?/addPlayer"
		use:enhance={() =>
			async ({ result, update }) => {
				await update();
				if (result.type === 'success' && typeof result.data?.createdId === 'string') {
					toggle(result.data.createdId);
				}
			}}
	>
		<input
			class="form-control"
			name="name"
			placeholder="Neuer Spieler"
			aria-label="Name des neuen Spielers"
			maxlength="40"
			autocomplete="off"
			required
		/>
		<button class="btn btn-secondary">Hinzufügen</button>
	</form>
</section>

<form
	method="POST"
	action="?/create"
	use:enhance={() => {
		starting = true;
		return async ({ update }) => {
			await update({ reset: false });
			starting = false;
		};
	}}
>
	<section class="card">
		<label class="card-title block" for="centsPerPoint">Cent pro Punkt</label>
		<input
			id="centsPerPoint"
			name="centsPerPoint"
			class="form-control"
			type="text"
			inputmode="decimal"
			placeholder="Ohne Geld"
			bind:value={centsPerPoint}
		/>
		<p class="form-hint">Leer lassen, um ohne Geld zu spielen.</p>
	</section>

	<input type="hidden" name="playerIds" value={selectedOrder.join(',')} />
	<button class="btn btn-primary" disabled={starting || selectedOrder.length < data.minPlayers}>
		Spiel starten
	</button>
</form>
