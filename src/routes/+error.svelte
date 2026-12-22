<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
</script>

<svelte:head><title>Fehler · Rommé</title></svelte:head>

<div class="empty-state">
	<h1 class="page-title">
		{page.status === 404 ? 'Nicht gefunden' : 'Da ist etwas schiefgelaufen'}
	</h1>
	<p>
		{page.status === 404
			? 'Diese Seite oder dieses Spiel gibt es nicht (mehr).'
			: 'Bitte prüfe die Verbindung zum Server und lade die Seite neu.'}
	</p>
	<a class="btn btn-primary" href={resolve('/')}>Zur Startseite</a>
</div>
