<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';

	const items = [
		{ href: '/', icon: '🏠', label: 'Start', exact: true },
		{ href: '/players', icon: '👥', label: 'Spieler', exact: false },
		{ href: '/games/new', icon: '➕', label: 'Neu', exact: false },
		{ href: '/history', icon: '📜', label: 'Verlauf', exact: false },
		{ href: '/statistics', icon: '📊', label: 'Statistik', exact: false },
		{ href: '/payments', icon: '💶', label: 'Zahlungen', exact: false }
	] as const;

	function isActive(href: string, exact: boolean): boolean {
		const path = page.url.pathname;
		return exact ? path === href : path === href || path.startsWith(href + '/');
	}
</script>

<nav class="bottom-nav">
	{#each items as item (item.href)}
		<a
			href={resolve(item.href)}
			class="bottom-nav-item"
			class:active={isActive(item.href, item.exact)}
		>
			<span class="bottom-nav-icon">{item.icon}</span>
			<span>{item.label}</span>
		</a>
	{/each}
</nav>
