import { db } from './db';
import { games } from './db/schema';
import { and, eq, isNotNull } from 'drizzle-orm';

export interface PaymentEntry {
	gameId: string;
	gameDate: Date;
	participantId: string;
	playerId: string;
	playerName: string;
	points: number;
	centsPerPoint: number;
	amountCents: number;
	isPaid: boolean;
}

export interface PlayerPaymentSummary {
	playerId: string;
	playerName: string;
	totalAmountCents: number;
	paidAmountCents: number;
	outstandingAmountCents: number;
}

export async function getPaymentEntries(): Promise<PaymentEntry[]> {
	const finishedGamesWithMoney = await db.query.games.findMany({
		where: and(eq(games.status, 'finished'), isNotNull(games.centsPerPoint)),
		with: {
			participants: { with: { player: true } },
			rounds: { with: { scores: true } }
		}
	});

	const entries: PaymentEntry[] = [];

	for (const game of finishedGamesWithMoney) {
		const centsPerPoint = game.centsPerPoint!;
		const totals: Record<string, number> = {};
		for (const p of game.participants) totals[p.id] = 0;
		for (const round of game.rounds) {
			for (const score of round.scores) {
				totals[score.gameParticipantId] = (totals[score.gameParticipantId] ?? 0) + score.points;
			}
		}

		for (const participant of game.participants) {
			const points = totals[participant.id] ?? 0;
			entries.push({
				gameId: game.id,
				gameDate: game.finishedAt ?? game.startedAt,
				participantId: participant.id,
				playerId: participant.playerId,
				playerName: participant.player.name,
				points,
				centsPerPoint,
				amountCents: Math.round(points * centsPerPoint),
				isPaid: participant.isPaid
			});
		}
	}

	return entries.sort((a, b) => b.gameDate.getTime() - a.gameDate.getTime());
}

export async function getPlayerPaymentSummaries(): Promise<PlayerPaymentSummary[]> {
	const entries = await getPaymentEntries();
	const byPlayer = new Map<string, PlayerPaymentSummary>();

	for (const entry of entries) {
		const existing = byPlayer.get(entry.playerId) ?? {
			playerId: entry.playerId,
			playerName: entry.playerName,
			totalAmountCents: 0,
			paidAmountCents: 0,
			outstandingAmountCents: 0
		};

		existing.totalAmountCents += entry.amountCents;
		if (entry.isPaid) {
			existing.paidAmountCents += entry.amountCents;
		} else {
			existing.outstandingAmountCents += entry.amountCents;
		}

		byPlayer.set(entry.playerId, existing);
	}

	return [...byPlayer.values()].sort((a, b) => b.outstandingAmountCents - a.outstandingAmountCents);
}
