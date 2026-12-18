import { pgTable, varchar, timestamp, text, integer, uniqueIndex, index, foreignKey, boolean, pgEnum } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const gameStatus = pgEnum("GameStatus", ['LOBBY', 'PLAYING', 'QUESTION', 'SHOWING_ANSWER', 'LEADERBOARD', 'FINISHED'])
export const questionType = pgEnum("QuestionType", ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'TYPE_ANSWER'])


export const prismaMigrations = pgTable("_prisma_migrations", {
	id: varchar({ length: 36 }).primaryKey().notNull(),
	checksum: varchar({ length: 64 }).notNull(),
	finishedAt: timestamp("finished_at", { withTimezone: true, mode: 'string' }),
	migrationName: varchar("migration_name", { length: 255 }).notNull(),
	logs: text(),
	rolledBackAt: timestamp("rolled_back_at", { withTimezone: true, mode: 'string' }),
	startedAt: timestamp("started_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	appliedStepsCount: integer("applied_steps_count").default(0).notNull(),
});

export const users = pgTable("users", {
	id: text().primaryKey().notNull(),
	email: text().notNull(),
	password: text().notNull(),
	name: text().notNull(),
	avatar: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("users_email_key").using("btree", table.email.asc().nullsLast().op("text_ops")),
]);

export const quizzes = pgTable("quizzes", {
	id: text().primaryKey().notNull(),
	title: text().notNull(),
	description: text(),
	coverImage: text(),
	isPublished: boolean().default(false).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
	userId: text().notNull(),
	category: text(),
	copyCount: integer().default(0).notNull(),
	difficulty: text(),
	forkedFromId: text(),
	playCount: integer().default(0).notNull(),
	publishedAt: timestamp({ precision: 3, mode: 'string' }),
}, (table) => [
	index("quizzes_category_idx").using("btree", table.category.asc().nullsLast().op("text_ops")),
	index("quizzes_isPublished_playCount_idx").using("btree", table.isPublished.asc().nullsLast().op("int4_ops"), table.playCount.asc().nullsLast().op("bool_ops")),
	index("quizzes_isPublished_updatedAt_idx").using("btree", table.isPublished.asc().nullsLast().op("bool_ops"), table.updatedAt.asc().nullsLast().op("bool_ops")),
	index("quizzes_userId_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.forkedFromId],
			foreignColumns: [table.id],
			name: "quizzes_forkedFromId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "quizzes_userId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const questions = pgTable("questions", {
	id: text().primaryKey().notNull(),
	questionText: text().notNull(),
	type: questionType().default('MULTIPLE_CHOICE').notNull(),
	timeLimit: integer().default(20).notNull(),
	points: integer().default(1000).notNull(),
	imageUrl: text(),
	order: integer().notNull(),
	quizId: text().notNull(),
}, (table) => [
	index("questions_quizId_idx").using("btree", table.quizId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.quizId],
			foreignColumns: [quizzes.id],
			name: "questions_quizId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const answers = pgTable("answers", {
	id: text().primaryKey().notNull(),
	answerText: text().notNull(),
	isCorrect: boolean().default(false).notNull(),
	color: text().default('red').notNull(),
	order: integer().notNull(),
	questionId: text().notNull(),
}, (table) => [
	index("answers_questionId_idx").using("btree", table.questionId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.questionId],
			foreignColumns: [questions.id],
			name: "answers_questionId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const gameSessions = pgTable("game_sessions", {
	id: text().primaryKey().notNull(),
	pin: text().notNull(),
	status: gameStatus().default('LOBBY').notNull(),
	currentQuestionIndex: integer().default(0).notNull(),
	startedAt: timestamp({ precision: 3, mode: 'string' }),
	endedAt: timestamp({ precision: 3, mode: 'string' }),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	quizId: text().notNull(),
	hostId: text().notNull(),
	lastHeartbeatAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("game_sessions_hostId_idx").using("btree", table.hostId.asc().nullsLast().op("text_ops")),
	index("game_sessions_pin_idx").using("btree", table.pin.asc().nullsLast().op("text_ops")),
	uniqueIndex("game_sessions_pin_key").using("btree", table.pin.asc().nullsLast().op("text_ops")),
	index("game_sessions_quizId_idx").using("btree", table.quizId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.hostId],
			foreignColumns: [users.id],
			name: "game_sessions_hostId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.quizId],
			foreignColumns: [quizzes.id],
			name: "game_sessions_quizId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
]);

export const players = pgTable("players", {
	id: text().primaryKey().notNull(),
	nickname: text().notNull(),
	score: integer().default(0).notNull(),
	rank: integer().default(0).notNull(),
	joinedAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	sessionId: text().notNull(),
}, (table) => [
	index("players_sessionId_idx").using("btree", table.sessionId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.sessionId],
			foreignColumns: [gameSessions.id],
			name: "players_sessionId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const playerAnswers = pgTable("player_answers", {
	id: text().primaryKey().notNull(),
	isCorrect: boolean().notNull(),
	responseTime: integer().notNull(),
	pointsEarned: integer().default(0).notNull(),
	answeredAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	playerId: text().notNull(),
	questionId: text().notNull(),
	answerId: text(),
}, (table) => [
	index("player_answers_playerId_idx").using("btree", table.playerId.asc().nullsLast().op("text_ops")),
	index("player_answers_questionId_idx").using("btree", table.questionId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.answerId],
			foreignColumns: [answers.id],
			name: "player_answers_answerId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "player_answers_playerId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.questionId],
			foreignColumns: [questions.id],
			name: "player_answers_questionId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
]);
