import { relations } from "drizzle-orm/relations";
import { quizzes, users, questions, answers, gameSessions, players, playerAnswers } from "./schema";

export const quizzesRelations = relations(quizzes, ({one, many}) => ({
	quiz: one(quizzes, {
		fields: [quizzes.forkedFromId],
		references: [quizzes.id],
		relationName: "quizzes_forkedFromId_quizzes_id"
	}),
	quizzes: many(quizzes, {
		relationName: "quizzes_forkedFromId_quizzes_id"
	}),
	user: one(users, {
		fields: [quizzes.userId],
		references: [users.id]
	}),
	questions: many(questions),
	gameSessions: many(gameSessions),
}));

export const usersRelations = relations(users, ({many}) => ({
	quizzes: many(quizzes),
	gameSessions: many(gameSessions),
}));

export const questionsRelations = relations(questions, ({one, many}) => ({
	quiz: one(quizzes, {
		fields: [questions.quizId],
		references: [quizzes.id]
	}),
	answers: many(answers),
	playerAnswers: many(playerAnswers),
}));

export const answersRelations = relations(answers, ({one, many}) => ({
	question: one(questions, {
		fields: [answers.questionId],
		references: [questions.id]
	}),
	playerAnswers: many(playerAnswers),
}));

export const gameSessionsRelations = relations(gameSessions, ({one, many}) => ({
	user: one(users, {
		fields: [gameSessions.hostId],
		references: [users.id]
	}),
	quiz: one(quizzes, {
		fields: [gameSessions.quizId],
		references: [quizzes.id]
	}),
	players: many(players),
}));

export const playersRelations = relations(players, ({one, many}) => ({
	gameSession: one(gameSessions, {
		fields: [players.sessionId],
		references: [gameSessions.id]
	}),
	playerAnswers: many(playerAnswers),
}));

export const playerAnswersRelations = relations(playerAnswers, ({one}) => ({
	answer: one(answers, {
		fields: [playerAnswers.answerId],
		references: [answers.id]
	}),
	player: one(players, {
		fields: [playerAnswers.playerId],
		references: [players.id]
	}),
	question: one(questions, {
		fields: [playerAnswers.questionId],
		references: [questions.id]
	}),
}));