<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let selectedOrder: string[] = $state([]);
	// Nur als Startwert gedacht (vorausgefüllt aus den Einstellungen) – danach frei editierbar,
	// daher bewusst kein $derived.
	let centsPerPoint = $state(
		untrack(() => (data.defaultCentsPerPoint != null ? String(data.defaultCentsPerPoint) : ''))
	);

	function toggle(playerId: string) {
		const index = selectedOrder.indexOf(playerId);
		if (index >= 0) {
			selectedOrder = selectedOrder.filter((id) => id !== playerId);
		} else if (selectedOrder.length < data.maxPlayers) {
			selectedOrder = [...selectedOrder, playerId];
		}
	}

	let canStart = $derived(
		selectedOrder.length >= data.minPlayers && selectedOrder.length <= data.maxPlayers
	);
</script>

<h1 class="page-title">Neues Spiel</h1>

{#if data.players.length < data.minPlayers}
	<div class="empty-state">
		Du brauchst mindestens {data.minPlayers} Spieler, um ein Spiel zu starten.<br />
		<a href={resolve('/players')}>Spieler anlegen →</a>
	</div>
{:else}
	<div class="card">
		<h2 class="card-title">Spieler auswählen ({selectedOrder.length} / {data.maxPlayers})</h2>
		<p class="muted">
			Tippe die Spieler in der Reihenfolge an, in der sie geben sollen. Der erste gibt in Runde 1.
		</p>

		<div class="chip-grid">
			{#each data.players as player (player.id)}
				{@const order = selectedOrder.indexOf(player.id)}
				<button
					type="button"
					class="chip"
					class:selected={order >= 0}
					onclick={() => toggle(player.id)}
				>
					<span>{player.name}</span>
					{#if order >= 0}
						<span class="chip-order">{order + 1}</span>
					{/if}
				</button>
			{/each}
		</div>
	</div>

	<div class="card">
		<h2 class="card-title">Geld-Tracking (optional)</h2>
		<p class="muted">Leer lassen, um für dieses Spiel keine Geldbeträge zu berechnen.</p>
		<div class="form-group">
			<label class="form-label" for="centsPerPoint">Cent pro Punkt</label>
			<input
				id="centsPerPoint"
				class="form-control"
				type="text"
				inputmode="decimal"
				placeholder="z.B. 0.5"
				bind:value={centsPerPoint}
			/>
		</div>
	</div>

	{#if form?.error}
		<div class="alert alert-danger">{form.error}</div>
	{/if}

	<form method="POST" action="?/create" use:enhance>
		<input type="hidden" name="playerIds" value={selectedOrder.join(',')} />
		<input type="hidden" name="centsPerPoint" value={centsPerPoint} />
		<button type="submit" class="btn btn-primary" disabled={!canStart}>Spiel starten</button>
	</form>
{/if}
