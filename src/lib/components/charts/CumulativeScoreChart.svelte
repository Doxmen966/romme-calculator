<script lang="ts">
	interface Participant {
		id: string;
		turnOrder: number;
		player: { name: string };
	}
	interface RoundCumulative {
		roundNumber: number;
		cumulativeByParticipant: Record<string, number>;
	}

	let { participants, data }: { participants: Participant[]; data: RoundCumulative[] } = $props();

	const LEFT = 34,
		RIGHT = 290,
		TOP = 10,
		BASELINE = 154;
	const PALETTE = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#a855f7', '#06b6d4'];

	const ordered = $derived([...participants].sort((a, b) => a.turnOrder - b.turnOrder));
	const rounds = $derived([...data].sort((a, b) => a.roundNumber - b.roundNumber));

	const allValues = $derived(rounds.flatMap((r) => Object.values(r.cumulativeByParticipant)));
	const minValue = $derived(Math.min(0, ...(allValues.length ? allValues : [0])));
	const maxValue = $derived(Math.max(1, ...(allValues.length ? allValues : [1])));
	const range = $derived(maxValue - minValue || 1);

	function xFor(index: number): number {
		return rounds.length <= 1
			? (LEFT + RIGHT) / 2
			: LEFT + (index / (rounds.length - 1)) * (RIGHT - LEFT);
	}
	function yFor(value: number): number {
		return BASELINE - ((value - minValue) / range) * (BASELINE - TOP);
	}

	const lines = $derived(
		ordered.map((participant, i) => ({
			id: participant.id,
			name: participant.player.name,
			color: PALETTE[i % PALETTE.length],
			points: rounds.map((r, idx) => ({
				x: xFor(idx),
				y: yFor(r.cumulativeByParticipant[participant.id] ?? 0)
			}))
		}))
	);

	const labelStep = $derived(Math.max(1, Math.ceil(rounds.length / 6)));
	const roundLabels = $derived(
		rounds
			.map((r, idx) => ({ idx, roundNumber: r.roundNumber }))
			.filter((x) => x.idx % labelStep === 0 || x.idx === rounds.length - 1)
			.map((x) => ({ x: xFor(x.idx), text: String(x.roundNumber) }))
	);
</script>

<div class="chart-wrap">
	<svg
		viewBox="0 0 300 190"
		class="cumulative-chart"
		role="img"
		aria-label="Punkteverlauf aller Spieler"
		preserveAspectRatio="xMidYMid meet"
	>
		<line x1={LEFT} y1={BASELINE} x2={RIGHT} y2={BASELINE} class="chart-axis" />
		<text x={LEFT - 4} y={TOP + 4} class="chart-axis-label chart-axis-label-y">
			{maxValue.toFixed(0)}
		</text>
		<text x={LEFT - 4} y={BASELINE + 4} class="chart-axis-label chart-axis-label-y">
			{minValue.toFixed(0)}
		</text>

		{#each roundLabels as label (label.x)}
			<text x={label.x} y={BASELINE + 14} class="chart-axis-label">{label.text}</text>
		{/each}

		{#each lines as line (line.id)}
			<polyline
				points={line.points.map((p) => `${p.x},${p.y}`).join(' ')}
				class="chart-line"
				style="stroke: {line.color};"
			/>
			{#each line.points as p, i (i)}
				<circle cx={p.x} cy={p.y} r="2.5" style="fill: {line.color};" />
			{/each}
		{/each}
	</svg>
	<div class="chart-legend">
		{#each lines as line (line.id)}
			<span><span class="legend-swatch" style="background: {line.color};"></span>{line.name}</span>
		{/each}
	</div>
</div>
