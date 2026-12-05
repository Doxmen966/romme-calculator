<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let editingPlayerId: string | null = $state(null);
</script>

<h1 class="page-title">Spieler</h1>

{#if form?.error}
	<div class="alert alert-danger">{form.error}</div>
{/if}

<div class="card">
	<h2 class="card-title">Neuen Spieler anlegen</h2>
	<form method="POST" action="?/create" use:enhance>
		<div class="form-group">
			<input class="form-control" name="name" placeholder="Name" autocomplete="off" />
		</div>
		<button type="submit" class="btn btn-primary">Hinzufügen</button>
	</form>
</div>

<div class="card">
	<h2 class="card-title">Alle Spieler</h2>

	{#if data.players.length === 0}
		<div class="empty-state">Noch keine Spieler angelegt.</div>
	{:else}
		<ul class="list">
			{#each data.players as player (player.id)}
				<li class="list-item">
					{#if editingPlayerId === player.id}
						<form
							method="POST"
							action="?/rename"
							use:enhance={() => {
								return async ({ update }) => {
									editingPlayerId = null;
									await update();
								};
							}}
							style="display: flex; gap: 8px; width: 100%; align-items: center;"
						>
							<input type="hidden" name="playerId" value={player.id} />
							<input class="form-control" name="name" value={player.name} autocomplete="off" />
							<button type="submit" class="btn btn-primary btn-sm">Speichern</button>
							<button
								type="button"
								class="btn btn-secondary btn-sm"
								onclick={() => (editingPlayerId = null)}
							>
								Abbrechen
							</button>
						</form>
					{:else}
						<span class="list-item-title">{player.name}</span>
						<div class="btn-row">
							<button
								class="btn btn-secondary btn-sm"
								onclick={() => (editingPlayerId = player.id)}
							>
								Umbenennen
							</button>
							<form method="POST" action="?/remove" use:enhance>
								<input type="hidden" name="playerId" value={player.id} />
								<button type="submit" class="btn btn-danger btn-sm">Entfernen</button>
							</form>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>
