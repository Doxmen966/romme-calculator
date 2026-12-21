<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Einstellungen · Rommé</title></svelte:head>

<h1 class="page-title">Einstellungen</h1>

{#if form && 'error' in form}
	<div class="alert alert-danger" role="alert">{form.error}</div>
{:else if form && 'message' in form}
	<div class="alert alert-success" role="status">{form.message}</div>
{/if}

<section class="card">
	<h2 class="card-title">Spielen um Geld</h2>
	<form
		method="POST"
		action="?/save"
		use:enhance={() =>
			({ update }) =>
				update({ reset: false })}
	>
		<label class="form-label" for="defaultCentsPerPoint">Cent pro Punkt als Vorgabe</label>
		<input
			id="defaultCentsPerPoint"
			class="form-control"
			name="defaultCentsPerPoint"
			type="text"
			inputmode="decimal"
			placeholder="Ohne Geld"
			value={data.defaultCentsPerPoint?.toLocaleString('de-DE', { useGrouping: false }) ?? ''}
		/>
		<p class="form-hint">Leer lassen, um neue Spiele ohne Geld vorzubelegen.</p>
		<button class="btn btn-primary">Speichern</button>
	</form>
</section>

<section class="card">
	<h2 class="card-title">Datensicherung</h2>
	<p class="muted">Enthält alle Spieler, Spiele und Zahlungen in einer Datei.</p>
	<a class="btn btn-secondary" href={resolve('/settings/backup')} download data-sveltekit-reload>
		Backup herunterladen
	</a>
</section>

<section class="card">
	<h2 class="card-title">Daten importieren</h2>
	<p class="muted">
		Fügt Spiele aus einem Backup oder einer <code>romme.db</code> der alten Version hinzu. Vorhandene
		Spiele bleiben unverändert, doppelte werden übersprungen.
	</p>
	<form method="POST" action="?/import" enctype="multipart/form-data" use:enhance>
		<input
			class="form-control"
			type="file"
			name="file"
			accept=".db,.sqlite,.sqlite3"
			aria-label="Backup-Datei"
			required
		/>
		<button class="btn btn-secondary">Importieren</button>
	</form>
</section>
