<script lang="ts">
	interface RoundBucketStat {
		bucketIndex: number;
		averagePoints: number;
		roundWinProbability: number | null;
		sampleSize: number;
	}

	let { buckets }: { buckets: RoundBucketStat[] } = $props();

	const LEFT = 30,
		RIGHT = 290,
		TOP = 10,
		BASELINE = 154;
	const BUCKET_COUNT = 8;

	const ordered = $derived([...buckets].sort((a, b) => a.bucketIndex - b.bucketIndex));
	const maxPoints = $derived(Math.max(1, ...ordered.map((b) => b.averagePoints)));
	const slotWidth = (RIGHT - LEFT) / BUCKET_COUNT;
	const barWidth = slotWidth * 0.6;

	const bars = $derived(
		ordered.map((b, i) => {
			const height = (b.averagePoints / maxPoints) * (BASELINE - TOP);
			const x = LEFT + i * slotWidth + (slotWidth - barWidth) / 2;
			return {
				x,
				y: BASELINE - height,
				width: barWidth,
				height,
				label: `${b.bucketIndex}/8`,
				averagePoints: b.averagePoints,
				sampleSize: b.sampleSize
			};
		})
	);

	const pointsOrNull = $derived(
		ordered.map((b, i) => {
			if (b.roundWinProbability === null) return null;
			const x = LEFT + i * slotWidth + slotWidth / 2;
			const y = TOP + (1 - b.roundWinProbability) * (BASELINE - TOP);
			return { x, y };
		})
	);

	const probabilityPoints = $derived(
		pointsOrNull.filter((p): p is { x: number; y: number } => p !== null)
	);

	const probabilitySegments = $derived.by(() => {
		const segments: { x: number; y: number }[][] = [];
		let current: { x: number; y: number }[] = [];
		for (const p of pointsOrNull) {
			if (p === null) {
				if (current.length > 1) segments.push(current);
				current = [];
			} else {
				current.push(p);
			}
		}
		if (current.length > 1) segments.push(current);
		return segments;
	});
</script>

<div class="chart-wrap">
	<svg viewBox="0 0 300 190" class="bucket-chart" preserveAspectRatio="xMidYMid meet">
		<line x1={LEFT} y1={BASELINE} x2={RIGHT} y2={BASELINE} class="chart-axis" />

		{#each bars as bar (bar.label)}
			<rect x={bar.x} y={bar.y} width={bar.width} height={bar.height} rx="2" class="chart-bar" />
			{#if bar.sampleSize > 0}
				<text x={bar.x + bar.width / 2} y={bar.y - 4} class="chart-value-label">
					{bar.averagePoints.toFixed(1)}
				</text>
			{/if}
			<text x={bar.x + bar.width / 2} y={BASELINE + 14} class="chart-axis-label">{bar.label}</text>
		{/each}

		{#each probabilitySegments as segment, i (i)}
			<polyline points={segment.map((p) => `${p.x},${p.y}`).join(' ')} class="chart-line" />
		{/each}
		{#each probabilityPoints as p, i (i)}
			<circle cx={p.x} cy={p.y} r="3" class="chart-dot" />
		{/each}
	</svg>
	<div class="chart-legend">
		<span><span class="legend-swatch legend-swatch-bar"></span>Ø Punkte je Achtel</span>
		<span><span class="legend-swatch legend-swatch-line"></span>Rundensieg-Wahrscheinlichkeit</span>
	</div>
</div>
