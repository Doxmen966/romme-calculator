<script lang="ts">
	import { resolve } from '$app/paths';
	import RoundBucketChart from '#lib/components/charts/RoundBucketChart.svelte';
	import { formatDecimal, joinNames } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	interface RoundBucketStat {
		bucketIndex: number;
		averagePoints: number;
		roundWinProbability: number | null;
		sampleSize: number;
	}

	let expandedPlayerIds: Set<string> = $state(new Set());
	let bucketCache: Record<string, RoundBucketStat[]> = $state({});
	let failedPlayerId: string | null = $state(null);

	async function toggleBucketChart(playerId: string) {
		if (expandedPlayerIds.has(playerId)) {
			expandedPlayerIds = new Set([...expandedPlayerIds].filter((id) => id !== playerId));
			return;
		}

		expandedPlayerIds = new Set([...expandedPlayerIds, playerId]);

		if (!bucketCache[playerId]) {
			try {
				const res = await fetch(resolve('/statistics/buckets/[playerId]', { playerId }));
				if (!res.ok) throw new Error(res.statusText);
				bucketCache[playerId] = (await res.json()) as RoundBucketStat[];
			} catch {
				failedPlayerId = playerId;
				expandedPlayerIds = new Set([...expandedPlayerIds].filter((id) => id !== playerId));
				return;
			}
		}
		failedPlayerId = null;
	}

	/** Alle Spieler mit dem besten Wert, damit bei Gleichstand niemand fehlt. */
	function leaders(value: (s: (typeof data.stats)[number]) => number, best: 'min' | 'max') {
		const target = Math[best](...data.stats.map(value));
		return {
			value: target,
			names: joinNames(data.stats.filter((s) => value(s) === target).map((s) => s.playerName))
		};
	}
</script>

<svelte:head><title>Statistik · Rommé</title></svelte:head>

<h1 class="page-title">Statistik</h1>

{#if data.stats.length === 0}
	<div class="empty-state">Noch keine beendeten Spiele für Statistiken vorhanden.</div>
{:else}
	{@const mostWins = leaders((s) => s.wins, 'max')}
	{@const highestRound = leaders((s) => s.highestSingleRoundScore, 'max')}
	{@const bestAverage = leaders((s) => s.averagePointsPerRound, 'min')}

	<div class="stat-grid">
		{#each [{ label: 'Meiste Siege', value: mostWins.value, names: mostWins.names }, { label: 'Bester Schnitt pro Runde', value: formatDecimal(bestAverage.value), names: bestAverage.names }, { label: 'Teuerste Runde', value: highestRound.value, names: highestRound.names }, { label: 'Spiele gesamt', value: data.totalGamesPlayed, names: '' }] as tile (tile.label)}
			<div class="stat-tile">
				<div class="stat-tile-label">{tile.label}</div>
				<div class="stat-tile-value">{tile.value}</div>
				<div class="muted">{tile.names}</div>
			</div>
		{/each}
	</div>

	<div class="card">
		<h2 class="card-title">Rangliste</h2>
		{#each data.stats as s, i (s.playerId)}
			<div class="rank-row">
				<div class="rank-number">{i + 1}</div>
				<div class="rank-name">{s.playerName}</div>
				<div class="rank-value">{s.wins} {s.wins === 1 ? 'Sieg' : 'Siege'}</div>
			</div>
		{/each}
	</div>

	<div class="card">
		<h2 class="card-title">Details pro Spieler</h2>
		{#each data.stats as s (s.playerId)}
			<div class="list-item" style="flex-direction: column; align-items: stretch;">
				<div class="list-item-title">{s.playerName}</div>
				<div class="stat-grid" style="margin-top: 8px;">
					<div class="stat-tile">
						<div class="stat-tile-label">Spiele / Siege</div>
						<div class="stat-tile-value">{s.gamesPlayed} / {s.wins}</div>
					</div>
					<div class="stat-tile">
						<div class="stat-tile-label">Siegquote</div>
						<div class="stat-tile-value">{formatDecimal(s.winRate * 100)} %</div>
					</div>
					<div class="stat-tile">
						<div class="stat-tile-label">Ø Punkte / Runde</div>
						<div class="stat-tile-value">{formatDecimal(s.averagePointsPerRound)}</div>
					</div>
					<div class="stat-tile">
						<div class="stat-tile-label">Ø Punkte / Spiel</div>
						<div class="stat-tile-value">{formatDecimal(s.averagePointsPerGame)}</div>
					</div>
					<div class="stat-tile">
						<div class="stat-tile-label">Ø Platzierung</div>
						<div class="stat-tile-value">{formatDecimal(s.averageFinishPosition)}</div>
					</div>
				</div>

				<button
					class="btn btn-secondary btn-sm"
					style="margin-top: 10px; width: auto; align-self: flex-start;"
					onclick={() => toggleBucketChart(s.playerId)}
				>
					{expandedPlayerIds.has(s.playerId)
						? 'Rundenverlauf ausblenden'
						: 'Rundenverlauf anzeigen'}
				</button>

				{#if failedPlayerId === s.playerId}
					<p class="form-hint">Der Rundenverlauf konnte nicht geladen werden.</p>
				{/if}
				{#if expandedPlayerIds.has(s.playerId)}
					<div style="margin-top: 10px;">
						{#if bucketCache[s.playerId]}
							<RoundBucketChart buckets={bucketCache[s.playerId]} />
						{:else}
							<p class="muted">Lade …</p>
						{/if}
					</div>
				{/if}
			</div>
		{/each}
	</div>
{/if}
