<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Icon from './Icon.svelte';

	const items = [
		{ href: '/', icon: 'home', label: 'Start' },
		{ href: '/history', icon: 'history', label: 'Verlauf' },
		{ href: '/games/new', icon: 'plus', label: 'Neues Spiel' },
		{ href: '/statistics', icon: 'chart', label: 'Statistik' },
		{ href: '/payments', icon: 'coins', label: 'Kasse' }
	] as const;
</script>

<nav class="bottom-nav" aria-label="Hauptnavigation">
	{#each items as item (item.href)}
		{@const active = page.url.pathname === item.href}
		<a
			href={resolve(item.href)}
			class="bottom-nav-item"
			class:active
			class:primary={item.icon === 'plus'}
			aria-current={active ? 'page' : undefined}
		>
			<span class="bottom-nav-icon"><Icon name={item.icon} /></span>
			<span>{item.label}</span>
		</a>
	{/each}
</nav>
