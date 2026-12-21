<script lang="ts">
	import '../app.css';
	import BottomNav from '#lib/components/BottomNav.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { browser, dev } from '$app/env';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	if (browser && !dev) {
		void navigator.serviceWorker?.register('/service-worker.js', { type: 'module' });
	}
</script>

<header class="app-header">
	<a href={resolve('/')} class="app-title"><span aria-hidden="true">♥</span> Rommé</a>
	<nav aria-label="Verwaltung">
		<a href={resolve('/players')} class="icon-btn" aria-label="Spieler"><Icon name="players" /></a>
		<a href={resolve('/settings')} class="icon-btn" aria-label="Einstellungen">
			<Icon name="settings" />
		</a>
	</nav>
</header>

<main class="app-content">
	{@render children()}
</main>

<BottomNav />
