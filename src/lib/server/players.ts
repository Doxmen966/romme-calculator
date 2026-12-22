import { db } from './db';
import { gameParticipants, players } from './db/schema';
import { asc, eq } from 'drizzle-orm';

export type Player = typeof players.$inferSelect;

const MAX_NAME_LENGTH = 40;

function getPlayers(isArchived: boolean): Player[] {
	return db.query.players
		.findMany({ where: eq(players.isArchived, isArchived), orderBy: asc(players.name) })
		.sync()
		.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export const getActivePlayers = () => getPlayers(false);
export const getArchivedPlayers = () => getPlayers(true);

/** Prüft den Namen; gleiche Namen wären in Tabellen und Statistik nicht zu unterscheiden. */
function validName(name: string, ownId?: string): string {
	const trimmed = name.trim();
	if (!trimmed) throw new Error('Der Name darf nicht leer sein.');
	if (trimmed.length > MAX_NAME_LENGTH) {
		throw new Error(`Der Name darf höchstens ${MAX_NAME_LENGTH} Zeichen lang sein.`);
	}

	const key = trimmed.toLocaleLowerCase('de');
	const same = db.query.players
		.findMany()
		.sync()
		.find((p) => p.id !== ownId && p.name.trim().toLocaleLowerCase('de') === key);
	if (same?.isArchived) {
		throw new Error(
			`„${same.name}“ gibt es schon unter den entfernten Spielern. Dort kannst du den Spieler wiederherstellen.`
		);
	}
	if (same) throw new Error(`Einen Spieler namens „${same.name}“ gibt es schon.`);
	return trimmed;
}

export function createPlayer(name: string): Player {
	return db
		.insert(players)
		.values({ name: validName(name) })
		.returning()
		.get();
}

export function renamePlayer(playerId: string, newName: string) {
	db.update(players)
		.set({ name: validName(newName, playerId) })
		.where(eq(players.id, playerId))
		.run();
}

/**
 * Entfernt einen Spieler. Spieler mit vorhandener Spielhistorie werden nur archiviert
 * (bleiben für Statistiken erhalten), unbenutzte Spieler werden endgültig gelöscht.
 */
export function removePlayer(playerId: string) {
	const hasHistory = db.query.gameParticipants
		.findFirst({ where: eq(gameParticipants.playerId, playerId) })
		.sync();

	if (hasHistory) {
		db.update(players).set({ isArchived: true }).where(eq(players.id, playerId)).run();
	} else {
		db.delete(players).where(eq(players.id, playerId)).run();
	}
}

export function restorePlayer(playerId: string) {
	db.update(players).set({ isArchived: false }).where(eq(players.id, playerId)).run();
}
