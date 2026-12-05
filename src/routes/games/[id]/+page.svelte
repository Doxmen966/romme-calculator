<script lang="ts">
	import { enhance } from '$app/forms';
	import CumulativeScoreChart from '#lib/components/charts/CumulativeScoreChart.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const ordered = $derived([...data.game.participants].sort((a, b) => a.turnOrder - b.turnOrder));
	const roundsOrdered = $derived(
		[...data.game.rounds].sort((a, b) => a.roundNumber - b.roundNumber)
	);
	const nextRoundNumber = $derived(data.game.rounds.length + 1);

	function dealerName(roundNumber: number): string {
		const dealerId = data.dealerByRound[roundNumber];
		return ordered.find((p) => p.id === dealerId)?.player.name ?? '?';
	}

	let editingRoundId: string | null = $state(null);
	let editingValues: Record<string, string> = $state({});

	function startEdit(round: (typeof roundsOrdered)[number]) {
		editingRoundId = round.id;
		const values: Record<string, string> = {};
		for (const p of ordered) {
			const score = round.scores.find((s) => s.gameParticipantId === p.id);
			values[p.id] = String(score?.points ?? 0);
		}
		editingValues = values;
	}

	function cancelEdit() {
		editingRoundId = null;
	}
</script>

<h1 class="page-title">
	Spiel vom {new Date(data.game.startedAt).toLocaleString('de-DE', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	})}
</h1>

{#if form?.error}
	<div class="alert alert-danger">{form.error}</div>
{/if}

<div class="card">
	<h2 class="card-title">Punktestand</h2>
	<div class="table-wrap">
		<table class="scoreboard">
			<thead>
				<tr>
					<th>Runde</th>
					<th>Geber</th>
					{#each ordered as p (p.id)}
						<th>{p.player.name}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each roundsOrdered as round (round.id)}
					{@const isCycleEnd = round.roundNumber % data.cycleLength === 0}
					{#if editingRoundId === round.id}
						<tr>
							<td>{round.roundNumber}</td>
							<td class="dealer-cell">{dealerName(round.roundNumber)}</td>
							{#each ordered as p (p.id)}
								<td>
									<input
										type="number"
										inputmode="numeric"
										class="form-control score-input edit-cell-input"
										bind:value={editingValues[p.id]}
										onfocus={(e) => e.currentTarget.select()}
									/>
								</td>
							{/each}
						</tr>
						<tr>
							<td colspan={ordered.length + 2} style="text-align: right;">
								<form
									method="POST"
									action="?/updateRound"
									use:enhance={() => {
										return async ({ update }) => {
											editingRoundId = null;
											await update();
										};
									}}
									style="display: inline-flex; gap: 8px;"
								>
									<input type="hidden" name="roundId" value={round.id} />
									{#each ordered as p (p.id)}
										<input type="hidden" name="points_{p.id}" value={editingValues[p.id]} />
									{/each}
									<button type="submit" class="btn btn-primary btn-sm">Speichern</button>
									<button type="button" class="btn btn-secondary btn-sm" onclick={cancelEdit}>
										Abbrechen
									</button>
								</form>
							</td>
						</tr>
					{:else}
						<tr class:cycle-end={isCycleEnd}>
							<td>{round.roundNumber}</td>
							<td class="dealer-cell">{dealerName(round.roundNumber)}</td>
							{#each ordered as p (p.id)}
								{@const score = round.scores.find((s) => s.gameParticipantId === p.id)}
								<td>{score?.points ?? 0}</td>
							{/each}
							<td class="scoreboard-actions">
								<button
									class="btn btn-secondary btn-sm"
									title="Runde bearbeiten"
									onclick={() => startEdit(round)}
								>
									✏️
								</button>
							</td>
						</tr>
					{/if}
				{/each}

				<tr class="next-round">
					<td>{nextRoundNumber}</td>
					<td class="dealer-cell">{dealerName(nextRoundNumber)}</td>
					{#each ordered as p (p.id)}
						<td>–</td>
					{/each}
				</tr>
			</tbody>
			<tfoot>
				<tr>
					<td>Gesamt</td>
					<td></td>
					{#each ordered as p (p.id)}
						<td>{data.totals[p.id]}</td>
					{/each}
				</tr>
			</tfoot>
		</table>
	</div>
</div>

{#if data.game.rounds.length >= 2}
	<div class="card">
		<h2 class="card-title">Punkteverlauf</h2>
		<CumulativeScoreChart participants={ordered} data={data.cumulative} />
	</div>
{/if}

<div class="card">
	<h2 class="card-title">Runde {nextRoundNumber} eintragen</h2>
	<form
		method="POST"
		action="?/addRound"
		use:enhance={() => {
			return async ({ update }) => {
				await update({ reset: true });
			};
		}}
	>
		{#each ordered as p (p.id)}
			<div class="form-group">
				<label class="form-label" for="points_{p.id}">{p.player.name}</label>
				<input
					id="points_{p.id}"
					name="points_{p.id}"
					type="number"
					inputmode="numeric"
					class="form-control score-input"
					placeholder="0"
					onfocus={(e) => e.currentTarget.select()}
				/>
			</div>
		{/each}
		<button type="submit" class="btn btn-primary">Runde speichern</button>
	</form>
</div>

<form method="POST" action="?/finish" use:enhance>
	<button type="submit" class="btn btn-secondary" disabled={data.game.rounds.length === 0}>
		Spiel beenden
	</button>
</form>
