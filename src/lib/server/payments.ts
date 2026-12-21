import { db } from './db';
import { gameParticipants } from './db/schema';
import { inArray } from 'drizzle-orm';
import { getFinishedGames, type GameWithRelations } from './games';
import { getStandings } from '#lib/scoring.js';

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
	outstandingAmountCents: number;
}

/** Beträge eines Spiels in Reihenfolge der Platzierung; leer, wenn ohne Geld gespielt wurde. */
export function getGamePayments(game: GameWithRelations): PaymentEntry[] {
	const { centsPerPoint } = game;
	if (centsPerPoint === null) return [];

	return getStandings(game).map(({ participantId, total }) => {
		const participant = game.participants.find((p) => p.id === participantId)!;
		return {
			gameId: game.id,
			gameDate: game.finishedAt ?? game.startedAt,
			participantId,
			playerId: participant.playerId,
			playerName: participant.player.name,
			points: total,
			centsPerPoint,
			amountCents: Math.round(total * centsPerPoint),
			isPaid: participant.isPaid
		};
	});
}

/** Alle Beträge, neueste Spiele zuerst. */
export function getPaymentEntries(): PaymentEntry[] {
	return getFinishedGames().flatMap(getGamePayments);
}

export function summarizePayments(entries: PaymentEntry[]): PlayerPaymentSummary[] {
	const byPlayer = new Map<string, PlayerPaymentSummary>();

	for (const entry of entries) {
		const summary = byPlayer.get(entry.playerId) ?? {
			playerId: entry.playerId,
			playerName: entry.playerName,
			totalAmountCents: 0,
			outstandingAmountCents: 0
		};
		summary.totalAmountCents += entry.amountCents;
		if (!entry.isPaid) summary.outstandingAmountCents += entry.amountCents;
		byPlayer.set(entry.playerId, summary);
	}

	return [...byPlayer.values()].sort((a, b) => b.outstandingAmountCents - a.outstandingAmountCents);
}

/** Markiert alle offenen Beträge eines Spielers aus beendeten Spielen als bezahlt. */
export function settlePlayer(playerId: string) {
	const ids = getPaymentEntries()
		.filter((e) => e.playerId === playerId && !e.isPaid)
		.map((e) => e.participantId);
	if (ids.length === 0) return;
	db.update(gameParticipants).set({ isPaid: true }).where(inArray(gameParticipants.id, ids)).run();
}
