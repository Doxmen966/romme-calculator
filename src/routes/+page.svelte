<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatDate, formatDateTime, joinNames } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const winners = (game: (typeof data.recentGames)[number]) =>
		joinNames(game.standings.filter((s) => s.rank === 1).map((s) => s.name));
</script>

<svelte:head><title>Rommé Rechner</title></svelte:head>

{#each data.activeGames as game (game.id)}
	<a class="card game-card" href={resolve('/games/[id]', { id: game.id })}>
		<div class="card-head">
			<h2 class="card-title">Runde {game.roundNumber} läuft</h2>
			<span class="muted">{formatDateTime(game.date)}</span>
		</div>
		{#each game.standings as s (s.participantId)}
			<div class="rank-row">
				<span class="rank-number">{s.rank}</span>
				<span class="rank-name">{s.name}</span>
				<span class="rank-value">{s.total}</span>
			</div>
		{/each}
		<span class="btn btn-primary">Weiterspielen</span>
	</a>
{:else}
	<div class="hero">
		<div class="hero-cards" aria-hidden="true"><span>♠</span><span>♥</span><span>♣</span></div>
		<h1 class="page-title">Bereit für die nächste Partie?</h1>
		<a class="btn btn-primary" href={resolve('/games/new')}>Neues Spiel starten</a>
	</div>
{/each}

{#if data.recentGames.length > 0}
	<section class="card">
		<div class="card-head">
			<h2 class="card-title">Zuletzt gespielt</h2>
			<a href={resolve('/history')}>Alle</a>
		</div>
		{#each data.recentGames as game (game.id)}
			<a class="list-item" href={resolve('/games/[id]/results', { id: game.id })}>
				<span class="grow">
					<strong>{winners(game)}</strong>
					<span class="muted block">
						mit {game.standings[0].total} Punkten gegen {joinNames(
							game.standings.filter((s) => s.rank > 1).map((s) => s.name)
						) || 'niemanden'}
					</span>
				</span>
				<span class="muted">{formatDate(game.date)}</span>
			</a>
		{/each}
	</section>
{/if}
