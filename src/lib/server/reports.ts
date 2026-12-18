import "server-only";

import prisma from "@/lib/prisma";
import { getUserIdFromToken } from "@/lib/server/session";

export async function getReportUserId(): Promise<string | null> {
    return getUserIdFromToken();
}

export function getReport(id: string, hostId: string) {
    return prisma.gameSession.findFirst({
        where: { id, hostId },
        select: {
            pin: true, status: true, createdAt: true, endedAt: true,
            currentQuestionIndex: true,
            quiz: {
                select: {
                    title: true,
                    questions: {
                        orderBy: { order: "asc" },
                        select: {
                            id: true, questionText: true,
                            answers: {
                                orderBy: { order: "asc" },
                                select: { answerText: true, isCorrect: true },
                            },
                        },
                    },
                },
            },
            players: {
                orderBy: [{ score: "desc" }, { joinedAt: "asc" }, { id: "asc" }],
                select: {
                    id: true, nickname: true, score: true,
                    answers: {
                        orderBy: { answeredAt: "asc" },
                        select: {
                            questionId: true, isCorrect: true,
                            responseTime: true, pointsEarned: true,
                            answer: { select: { answerText: true } },
                        },
                    },
                },
            },
        },
    });
}
