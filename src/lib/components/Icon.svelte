<script lang="ts" module>
	const paths = {
		home: 'M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5',
		history: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2',
		plus: 'M12 5v14M5 12h14',
		chart: 'M4 20h16M7 16v-5M12 16V5M17 16V9',
		coins: 'M9 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM15.5 10.3A6 6 0 1 1 10.3 18',
		players:
			'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 3.3a4 4 0 0 1 0 7.4M18.5 14.6A6 6 0 0 1 22 20v1',
		settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5',
		edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
		trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
		undo: 'M8 5L3 10l5 5M3 10h11a6 6 0 0 1 0 12h-3'
	};
	export type IconName = keyof typeof paths;
</script>

<script lang="ts">
	let { name, size = 22 }: { name: IconName; size?: number } = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	<path d={paths[name]} />
</svg>
