import { db } from './db';
import { gameParticipants, players } from './db/schema';
import { asc, eq } from 'drizzle-orm';

export type Player = typeof players.$inferSelect;

export async function getActivePlayers(): Promise<Player[]> {
	return db.query.players.findMany({
		where: eq(players.isArchived, false),
		orderBy: asc(players.name)
	});
}

export async function createPlayer(name: string): Promise<Player> {
	const trimmed = name.trim();
	if (!trimmed) {
		throw new Error('Der Name darf nicht leer sein.');
	}

	const [player] = await db.insert(players).values({ name: trimmed }).returning();
	return player;
}

export async function renamePlayer(playerId: string, newName: string): Promise<void> {
	const trimmed = newName.trim();
	if (!trimmed) {
		throw new Error('Der Name darf nicht leer sein.');
	}

	await db.update(players).set({ name: trimmed }).where(eq(players.id, playerId));
}

/**
 * Entfernt einen Spieler. Spieler mit vorhandener Spielhistorie werden nur archiviert
 * (bleiben für Statistiken erhalten), unbenutzte Spieler werden endgültig gelöscht.
 */
export async function removePlayer(playerId: string): Promise<void> {
	const hasHistory = await db.query.gameParticipants.findFirst({
		where: eq(gameParticipants.playerId, playerId)
	});

	if (hasHistory) {
		await db.update(players).set({ isArchived: true }).where(eq(players.id, playerId));
	} else {
		await db.delete(players).where(eq(players.id, playerId));
	}
}
