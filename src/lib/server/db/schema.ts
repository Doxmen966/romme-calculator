import { relations } from 'drizzle-orm';
import { integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const id = () =>
	text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID());

export const players = sqliteTable('players', {
	id: id(),
	name: text('name').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
	isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false)
});

export const games = sqliteTable('games', {
	id: id(),
	startedAt: integer('started_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
	finishedAt: integer('finished_at', { mode: 'timestamp' }),
	status: text('status', { enum: ['in_progress', 'finished'] })
		.notNull()
		.default('in_progress'),
	winnerParticipantId: text('winner_participant_id'),
	/** Cent-Betrag pro Punkt für dieses Spiel; null = Geld-Tracking für dieses Spiel deaktiviert. */
	centsPerPoint: real('cents_per_point')
});

export const gameParticipants = sqliteTable(
	'game_participants',
	{
		id: id(),
		gameId: text('game_id')
			.notNull()
			.references(() => games.id, { onDelete: 'cascade' }),
		playerId: text('player_id')
			.notNull()
			.references(() => players.id),
		turnOrder: integer('turn_order').notNull(),
		isPaid: integer('is_paid', { mode: 'boolean' }).notNull().default(false)
	},
	(table) => [uniqueIndex('game_participants_game_turn_idx').on(table.gameId, table.turnOrder)]
);

export const rounds = sqliteTable(
	'rounds',
	{
		id: id(),
		gameId: text('game_id')
			.notNull()
			.references(() => games.id, { onDelete: 'cascade' }),
		roundNumber: integer('round_number').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.$defaultFn(() => new Date())
	},
	(table) => [uniqueIndex('rounds_game_number_idx').on(table.gameId, table.roundNumber)]
);

export const roundScores = sqliteTable(
	'round_scores',
	{
		id: id(),
		roundId: text('round_id')
			.notNull()
			.references(() => rounds.id, { onDelete: 'cascade' }),
		gameParticipantId: text('game_participant_id')
			.notNull()
			.references(() => gameParticipants.id, { onDelete: 'cascade' }),
		points: integer('points').notNull()
	},
	(table) => [
		uniqueIndex('round_scores_round_participant_idx').on(table.roundId, table.gameParticipantId)
	]
);

/** Einzeiliges Einstellungs-"Dokument" der App (immer id='app'). */
export const settings = sqliteTable('settings', {
	id: text('id').primaryKey().default('app'),
	defaultCentsPerPoint: real('default_cents_per_point')
});

export const playersRelations = relations(players, ({ many }) => ({
	participations: many(gameParticipants)
}));

export const gamesRelations = relations(games, ({ many, one }) => ({
	participants: many(gameParticipants),
	rounds: many(rounds),
	winnerParticipant: one(gameParticipants, {
		fields: [games.winnerParticipantId],
		references: [gameParticipants.id]
	})
}));

export const gameParticipantsRelations = relations(gameParticipants, ({ one, many }) => ({
	game: one(games, { fields: [gameParticipants.gameId], references: [games.id] }),
	player: one(players, { fields: [gameParticipants.playerId], references: [players.id] }),
	scores: many(roundScores)
}));

export const roundsRelations = relations(rounds, ({ one, many }) => ({
	game: one(games, { fields: [rounds.gameId], references: [games.id] }),
	scores: many(roundScores)
}));

export const roundScoresRelations = relations(roundScores, ({ one }) => ({
	round: one(rounds, { fields: [roundScores.roundId], references: [rounds.id] }),
	participant: one(gameParticipants, {
		fields: [roundScores.gameParticipantId],
		references: [gameParticipants.id]
	})
}));
