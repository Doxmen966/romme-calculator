<script lang="ts">
	import { enhance } from '$app/forms';
	import { getDealer, getTotalScores } from '#lib/scoring.js';
	import type { GameWithRelations, RoundWithScores } from '#lib/server/games.js';
	import Icon from './Icon.svelte';

	let { game, editing = $bindable(false) }: { game: GameWithRelations; editing?: boolean } =
		$props();

	const participants = $derived(game.participants);
	const totals = $derived(getTotalScores(game));

	let editingRoundId: string | null = $state(null);
	let saving = $state(false);

	function setEditing(roundId: string | null) {
		editingRoundId = roundId;
		editing = roundId !== null;
	}

	const pointsOf = (round: RoundWithScores, participantId: string) =>
		round.scores.find((s) => s.gameParticipantId === participantId)?.points ?? 0;
</script>

<form
	id="edit-round"
	method="POST"
	action="?/updateRound"
	use:enhance={() => {
		saving = true;
		return async ({ result, update }) => {
			await update({ reset: false });
			saving = false;
			if (result.type === 'success') setEditing(null);
		};
	}}
></form>

<div class="table-wrap">
	<table class="scoreboard">
		<thead>
			<tr>
				<th scope="col">Nr.</th>
				{#each participants as p (p.id)}
					<th scope="col">{p.player.name}</th>
				{/each}
				<th><span class="visually-hidden">Bearbeiten</span></th>
			</tr>
		</thead>
		<tbody>
			{#each game.rounds as round (round.id)}
				{@const dealerId = getDealer(participants, round.roundNumber).id}
				{@const best = Math.min(...round.scores.map((s) => s.points))}
				<tr class:cycle-end={round.roundNumber % participants.length === 0}>
					<th scope="row">{round.roundNumber}</th>
					{#if editingRoundId === round.id}
						{#each participants as p (p.id)}
							<td>
								<input
									form="edit-round"
									name="points_{p.id}"
									type="number"
									inputmode="numeric"
									step="1"
									class="form-control edit-cell-input"
									value={pointsOf(round, p.id)}
									aria-label="Punkte {p.player.name}, Runde {round.roundNumber}"
									onfocus={(e) => e.currentTarget.select()}
								/>
							</td>
						{/each}
						<td></td>
					{:else}
						{#each participants as p (p.id)}
							{@const points = pointsOf(round, p.id)}
							<td class:best={points === best}>
								{points}{#if p.id === dealerId}<span class="dealer-dot" title="Geber">
										<span class="visually-hidden">(Geber)</span>
									</span>{/if}
							</td>
						{/each}
						<td>
							<button
								class="icon-btn"
								aria-label="Runde {round.roundNumber} bearbeiten"
								onclick={() => setEditing(round.id)}
							>
								<Icon name="edit" size={16} />
							</button>
						</td>
					{/if}
				</tr>
				{#if editingRoundId === round.id}
					<tr>
						<td colspan={participants.length + 2}>
							<div class="btn-row edit-actions">
								<input form="edit-round" type="hidden" name="roundId" value={round.id} />
								<button
									type="button"
									class="btn btn-secondary btn-sm"
									onclick={() => setEditing(null)}
								>
									Abbrechen
								</button>
								<button form="edit-round" class="btn btn-primary btn-sm" disabled={saving}>
									Speichern
								</button>
							</div>
						</td>
					</tr>
				{/if}
			{/each}
		</tbody>
		<tfoot>
			<tr>
				<th scope="row">Σ</th>
				{#each participants as p (p.id)}
					<td>{totals[p.id]}</td>
				{/each}
				<td></td>
			</tr>
		</tfoot>
	</table>
</div>
<p class="table-legend"><span class="dealer-dot"></span> hat gegeben</p>
