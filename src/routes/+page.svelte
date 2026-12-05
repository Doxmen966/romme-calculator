<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<h1 class="page-title">Willkommen</h1>

<a class="btn btn-primary" href={resolve('/games/new')}>➕ Neues Spiel starten</a>

<div class="card" style="margin-top: 16px;">
	<h2 class="card-title">Laufende Spiele</h2>

	{#if data.activeGames.length === 0}
		<div class="empty-state">Kein Spiel läuft gerade.</div>
	{:else}
		<ul class="list">
			{#each data.activeGames as game (game.id)}
				<li class="list-item">
					<a href={resolve('/games/[id]', { id: game.id })}>
						<div class="list-item-title">
							{[...game.participants]
								.sort((a, b) => a.turnOrder - b.turnOrder)
								.map((p) => p.player.name)
								.join(', ')}
						</div>
						<div class="muted">
							Gestartet am {new Date(game.startedAt).toLocaleString('de-DE', {
								day: '2-digit',
								month: '2-digit',
								year: 'numeric',
								hour: '2-digit',
								minute: '2-digit'
							})}
						</div>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</div>
