<script lang="ts">
	import '../app.css';
	import BottomNav from '#lib/components/BottomNav.svelte';
	import { browser, dev } from '$app/env';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	if (browser && !dev) {
		void navigator.serviceWorker?.register('/service-worker.js', { type: 'module' });
	}
</script>

<div class="app-shell">
	<header class="app-header">
		<span class="app-title">🃏 Romme Rechner</span>
		<a
			href={resolve('/settings')}
			class="settings-link"
			title="Einstellungen"
			aria-label="Einstellungen"
		>
			⚙️
		</a>
	</header>

	<main class="app-content">
		{@render children()}
	</main>

	<BottomNav />
</div>

<style>
	.app-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.settings-link {
		font-size: 1.2rem;
		line-height: 1;
	}
</style>
