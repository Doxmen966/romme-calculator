<script lang="ts">
	import RoundBucketChart from '#lib/components/charts/RoundBucketChart.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	interface RoundBucketStat {
		bucketIndex: number;
		averagePoints: number;
		roundWinProbability: number | null;
		sampleSize: number;
	}

	let expandedPlayerIds: Set<string> = $state(new Set());
	let bucketCache: Record<string, RoundBucketStat[]> = $state({});
	let loadingPlayerId: string | null = $state(null);

	async function toggleBucketChart(playerId: string) {
		if (expandedPlayerIds.has(playerId)) {
			expandedPlayerIds = new Set([...expandedPlayerIds].filter((id) => id !== playerId));
			return;
		}

		expandedPlayerIds = new Set([...expandedPlayerIds, playerId]);

		if (!bucketCache[playerId]) {
			loadingPlayerId = playerId;
			const res = await fetch(`/statistics/buckets/${playerId}`);
			const buckets = (await res.json()) as RoundBucketStat[];
			bucketCache = { ...bucketCache, [playerId]: buckets };
			loadingPlayerId = null;
		}
	}
</script>

<h1 class="page-title">Statistik</h1>

{#if data.stats.length === 0}
	<div class="empty-state">Noch keine beendeten Spiele für Statistiken vorhanden.</div>
{:else}
	{@const mostWins = [...data.stats].sort((a, b) => b.wins - a.wins)[0]}
	{@const highestRound = [...data.stats].sort(
		(a, b) => b.highestSingleRoundScore - a.highestSingleRoundScore
	)[0]}
	{@const bestAverage = [...data.stats].sort(
		(a, b) => a.averagePointsPerRound - b.averagePointsPerRound
	)[0]}

	<div class="stat-grid">
		<div class="stat-tile">
			<div class="stat-tile-label">Am öftesten gewonnen</div>
			<div class="stat-tile-value">{mostWins.playerName} ({mostWins.wins})</div>
		</div>
		<div class="stat-tile">
			<div class="stat-tile-label">Meiste Punkte in einer Runde</div>
			<div class="stat-tile-value">
				{highestRound.playerName} ({highestRound.highestSingleRoundScore})
			</div>
		</div>
		<div class="stat-tile">
			<div class="stat-tile-label">Beste Runde Ø</div>
			<div class="stat-tile-value">
				{bestAverage.playerName} ({bestAverage.averagePointsPerRound.toFixed(1)})
			</div>
		</div>
		<div class="stat-tile">
			<div class="stat-tile-label">Spiele gesamt</div>
			<div class="stat-tile-value">{data.totalGamesPlayed}</div>
		</div>
	</div>

	<div class="card" style="margin-top: 16px;">
		<h2 class="card-title">Rangliste</h2>
		{#each data.stats as s, i (s.playerId)}
			<div class="rank-row">
				<div class="rank-number">{i + 1}</div>
				<div class="rank-name">{s.playerName}</div>
				<div class="rank-value">{s.wins} 🏆</div>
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
						<div class="stat-tile-value">{(s.winRate * 100).toFixed(1)} %</div>
					</div>
					<div class="stat-tile">
						<div class="stat-tile-label">Ø Punkte / Runde</div>
						<div class="stat-tile-value">{s.averagePointsPerRound.toFixed(1)}</div>
					</div>
					<div class="stat-tile">
						<div class="stat-tile-label">Ø Punkte / Spiel</div>
						<div class="stat-tile-value">{s.averagePointsPerGame.toFixed(1)}</div>
					</div>
					<div class="stat-tile">
						<div class="stat-tile-label">Ø Platzierung</div>
						<div class="stat-tile-value">{s.averageFinishPosition.toFixed(1)}</div>
					</div>
				</div>

				<button
					class="btn btn-secondary btn-sm"
					style="margin-top: 10px; width: auto; align-self: flex-start;"
					onclick={() => toggleBucketChart(s.playerId)}
				>
					📈 {expandedPlayerIds.has(s.playerId)
						? 'Rundenverlauf ausblenden'
						: 'Rundenverlauf anzeigen'}
				</button>

				{#if expandedPlayerIds.has(s.playerId)}
					<div style="margin-top: 10px;">
						{#if loadingPlayerId === s.playerId}
							<p class="muted">Lade...</p>
						{:else if bucketCache[s.playerId]}
							<RoundBucketChart buckets={bucketCache[s.playerId]} />
						{/if}
					</div>
				{/if}
			</div>
		{/each}
	</div>
{/if}
