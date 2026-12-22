<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import { confirmFirst } from '#lib/confirm.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let editingPlayerId: string | null = $state(null);
</script>

<svelte:head><title>Spieler · Rommé</title></svelte:head>

<h1 class="page-title">Spieler</h1>

{#if form?.error}
	<div class="alert alert-danger" role="alert">{form.error}</div>
{/if}

<section class="card">
	{#each data.players as player (player.id)}
		<div class="list-item">
			{#if editingPlayerId === player.id}
				<form
					class="inline-form grow"
					method="POST"
					action="?/rename"
					use:enhance={() =>
						async ({ result, update }) => {
							await update({ reset: false });
							if (result.type === 'success') editingPlayerId = null;
						}}
				>
					<input type="hidden" name="playerId" value={player.id} />
					<input
						class="form-control"
						name="name"
						value={player.name}
						aria-label="Neuer Name für {player.name}"
						maxlength="40"
						autocomplete="off"
						required
					/>
					<button class="btn btn-primary btn-sm">Speichern</button>
					<button
						type="button"
						class="btn btn-secondary btn-sm"
						onclick={() => (editingPlayerId = null)}
					>
						Abbrechen
					</button>
				</form>
			{:else}
				<strong class="grow">{player.name}</strong>
				<button
					class="icon-btn"
					aria-label="{player.name} umbenennen"
					onclick={() => (editingPlayerId = player.id)}
				>
					<Icon name="edit" size={18} />
				</button>
				<form
					method="POST"
					action="?/remove"
					use:enhance={confirmFirst(
						`${player.name} entfernen? Bereits gespielte Spiele und die Statistik bleiben erhalten.`
					)}
				>
					<input type="hidden" name="playerId" value={player.id} />
					<button class="icon-btn" aria-label="{player.name} entfernen">
						<Icon name="trash" size={18} />
					</button>
				</form>
			{/if}
		</div>
	{:else}
		<div class="empty-state">Noch keine Spieler angelegt.</div>
	{/each}

	<form class="inline-form" method="POST" action="?/create" use:enhance>
		<input
			class="form-control"
			name="name"
			placeholder="Neuer Spieler"
			aria-label="Name des neuen Spielers"
			maxlength="40"
			autocomplete="off"
			required
		/>
		<button class="btn btn-primary">Hinzufügen</button>
	</form>
</section>

{#if data.archived.length > 0}
	<section class="card">
		<h2 class="card-title">Entfernte Spieler</h2>
		{#each data.archived as player (player.id)}
			<div class="list-item">
				<span class="grow muted">{player.name}</span>
				<form method="POST" action="?/restore" use:enhance>
					<input type="hidden" name="playerId" value={player.id} />
					<button class="btn btn-secondary btn-sm">Wiederherstellen</button>
				</form>
			</div>
		{/each}
	</section>
{/if}
