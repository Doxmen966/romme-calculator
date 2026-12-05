<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let saved = $state(false);
</script>

<h1 class="page-title">Einstellungen</h1>

{#if form?.error}
	<div class="alert alert-danger">{form.error}</div>
{/if}
{#if saved}
	<div class="alert alert-success">Gespeichert.</div>
{/if}

<div class="card">
	<h2 class="card-title">Geld-Tracking</h2>
	<p class="muted">
		Standard-Cent-Betrag pro Punkt, der beim Start eines neuen Spiels vorausgefüllt wird. Leer
		lassen, um Geld-Tracking standardmäßig zu deaktivieren.
	</p>
	<form
		method="POST"
		action="?/save"
		use:enhance={() => {
			saved = false;
			return async ({ update }) => {
				await update();
				saved = true;
			};
		}}
	>
		<div class="form-group">
			<label class="form-label" for="defaultCentsPerPoint">Cent pro Punkt</label>
			<input
				id="defaultCentsPerPoint"
				class="form-control"
				name="defaultCentsPerPoint"
				type="text"
				inputmode="decimal"
				placeholder="z.B. 0.5"
				value={data.defaultCentsPerPoint ?? ''}
			/>
		</div>
		<button type="submit" class="btn btn-primary">Speichern</button>
	</form>
</div>
