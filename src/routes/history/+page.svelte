<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import { confirmFirst } from '#lib/confirm.js';
	import { formatDateTime, joinNames } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Verlauf · Rommé</title></svelte:head>

<h1 class="page-title">Verlauf</h1>

{#each data.games as game (game.id)}
	<article class="card">
		<div class="card-head">
			<a class="grow" href={resolve('/games/[id]/results', { id: game.id })}>
				<h2 class="card-title">
					🏆 {joinNames(game.standings.filter((s) => s.rank === 1).map((s) => s.name))}
				</h2>
				<span class="muted">{formatDateTime(game.date)} · {game.rounds} Runden</span>
			</a>
			<form
				method="POST"
				action="?/remove"
				use:enhance={confirmFirst(
					'Dieses Spiel mit allen Runden endgültig löschen? Es fehlt dann auch in Statistik und Kasse.'
				)}
			>
				<input type="hidden" name="gameId" value={game.id} />
				<button class="icon-btn" aria-label="Spiel vom {formatDateTime(game.date)} löschen">
					<Icon name="trash" size={18} />
				</button>
			</form>
		</div>
		<div class="result-line">
			{#each game.standings as s (s.participantId)}
				<span>{s.name} <strong>{s.total}</strong></span>
			{/each}
		</div>
	</article>
{:else}
	<div class="empty-state">Noch keine beendeten Spiele.</div>
{/each}
