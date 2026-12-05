<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function confirmDelete(event: SubmitEvent) {
		if (
			!confirm(
				'Dieses Spiel und alle zugehörigen Runden unwiderruflich löschen? Es fließt danach auch nicht mehr in die Statistik ein.'
			)
		) {
			event.preventDefault();
		}
	}
</script>

<h1 class="page-title">Verlauf</h1>

{#if data.games.length === 0}
	<div class="empty-state">Noch keine beendeten Spiele.</div>
{:else}
	<div class="card">
		<ul class="list">
			{#each data.games as game (game.id)}
				{@const winnerName = game.winnerParticipant?.player.name ?? '?'}
				<li class="list-item">
					<a href={resolve('/games/[id]/results', { id: game.id })} style="flex: 1; min-width: 0;">
						<div class="list-item-title">
							{new Date(game.finishedAt ?? game.startedAt).toLocaleString('de-DE', {
								day: '2-digit',
								month: '2-digit',
								year: 'numeric',
								hour: '2-digit',
								minute: '2-digit'
							})}
						</div>
						<div class="muted">
							{game.participants.length} Spieler &middot; {game.rounds.length} Runden
						</div>
					</a>
					<div class="btn-row" style="width: auto; align-items: center; flex-shrink: 0;">
						<span class="winner-badge">🏆 {winnerName}</span>
						<form method="POST" action="?/remove" use:enhance onsubmit={confirmDelete}>
							<input type="hidden" name="gameId" value={game.id} />
							<button type="submit" class="btn btn-danger btn-sm" title="Spiel löschen">🗑</button>
						</form>
					</div>
				</li>
			{/each}
		</ul>
	</div>
{/if}
