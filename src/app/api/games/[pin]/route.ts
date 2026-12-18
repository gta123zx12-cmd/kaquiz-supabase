import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { broadcastGameUpdate } from "@/lib/server/realtime-broadcast";
import { getUserIdFromToken as getUserFromToken } from "@/lib/server/session";
import { enforceRateLimit, getClientIp } from "@/lib/server/rate-limit";
import type { ApiResponse } from "@/types";


interface RouteParams {
    params: Promise<{ pin: string }>;
}

// GET /api/games/[pin] - Get game session by PIN
export async function GET(request: NextRequest, { params }: RouteParams) {
    try {
        const { pin } = await params;

        const limited = await enforceRateLimit(request, [
            { bucket: `game-state:ip:${getClientIp(request)}`, limit: 1200, windowSeconds: 60 },
        ]);
        if (limited) return limited;

        const gameSession = await prisma.gameSession.findUnique({
            where: { pin },
            include: {
                quiz: {
                    select: {
                        id: true,
                        title: true,
                        description: true,
                        questions: {
                            select: {
                                id: true,
                                questionText: true,
                                type: true,
                                timeLimit: true,
                                points: true,
                                imageUrl: true,
                                order: true,
                                answers: {
                                    select: {
                                        id: true,
                                        answerText: true,
                                        color: true,
                                        order: true,
                                        // Don't expose isCorrect to players!
                                    },
                                    orderBy: { order: "asc" },
                                },
                            },
                            orderBy: { order: "asc" },
                        },
                    },
                },
                players: {
                    select: {
                        id: true,
                        nickname: true,
                        score: true,
                        rank: true,
                    },
                    orderBy: { score: "desc" },
                },
            },
        });

        if (!gameSession) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "ไม่พบเกมนี้" },
                { status: 404 }
            );
        }

        const playerId = request.nextUrl.searchParams.get("playerId");
        const currentQuestion = gameSession.quiz.questions[gameSession.currentQuestionIndex];
        const myAnswer = playerId && currentQuestion && gameSession.players.some((player) => player.id === playerId)
            ? await prisma.playerAnswer.findFirst({
                where: { playerId, questionId: currentQuestion.id },
                select: { questionId: true, answerId: true, isCorrect: true, pointsEarned: true },
            })
            : null;

        return NextResponse.json<ApiResponse>({
            success: true,
            data: {
                ...gameSession,
                myAnswer: myAnswer && gameSession.status === "QUESTION"
                    ? { ...myAnswer, isCorrect: null, pointsEarned: null }
                    : myAnswer,
                serverNow: new Date().toISOString(),
            },
        }, { headers: { "Cache-Control": "private, no-store" } });
    } catch (error) {
        console.error("Get game error:", error);
        return NextResponse.json<ApiResponse>(
            { success: false, error: "เกิดข้อผิดพลาด" },
            { status: 500 }
        );
    }
}

// PUT /api/games/[pin] - Update game status (for host)
export async function PUT(request: NextRequest, { params }: RouteParams) {
    try {
        const userId = await getUserFromToken();
        const { pin } = await params;

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "กรุณาเข้าสู่ระบบ" },
                { status: 401 }
            );
        }

        const gameSession = await prisma.gameSession.findUnique({
            where: { pin },
            select: { hostId: true },
        });

        if (!gameSession) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "ไม่พบเกมนี้" },
                { status: 404 }
            );
        }

        if (gameSession.hostId !== userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "คุณไม่ใช่ Host ของเกมนี้" },
                { status: 403 }
            );
        }

        const limited = await enforceRateLimit(request, [
            { bucket: `game-state-update:user:${userId}`, limit: 120, windowSeconds: 60 },
        ]);
        if (limited) return limited;

        const body = await request.json();
        const { status, currentQuestionIndex } = body;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const updateData: Record<string, any> = {};

        if (status) {
            updateData.status = status;
            if (status === "PLAYING" || status === "QUESTION") {
                updateData.startedAt = new Date();
            }
            if (status === "FINISHED") {
                updateData.endedAt = new Date();
            }
        }

        if (typeof currentQuestionIndex === "number") {
            updateData.currentQuestionIndex = currentQuestionIndex;
        }

        const updated = await prisma.gameSession.update({
            where: { pin },
            data: updateData,
            include: {
                quiz: {
                    include: {
                        questions: {
                            include: {
                                answers: { orderBy: { order: "asc" } },
                                playerAnswers: {
                                    where: { player: { session: { pin } } },
                                    select: { playerId: true, answerId: true },
                                },
                            },
                            orderBy: { order: "asc" },
                        },
                    },
                },
                players: {
                    orderBy: { score: "desc" },
                },
            },
        });

        await broadcastGameUpdate(pin, "session");

        return NextResponse.json<ApiResponse>({
            success: true,
            data: updated,
        });
    } catch (error) {
        console.error("Update game error:", error);
        return NextResponse.json<ApiResponse>(
            { success: false, error: "เกิดข้อผิดพลาด" },
            { status: 500 }
        );
    }
}
