import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { generateGamePin } from "@/lib/auth";
import { getUserIdFromToken as getUserFromToken } from "@/lib/server/session";
import { enforceRateLimit, getClientIp } from "@/lib/server/rate-limit";
import type { ApiResponse } from "@/types";

// POST /api/games - Create a new game session
export async function POST(request: NextRequest) {
    try {
        const userId = await getUserFromToken();

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "กรุณาเข้าสู่ระบบ" },
                { status: 401 }
            );
        }

        const limited = await enforceRateLimit(request, [
            { bucket: `games:create:user:${userId}`, limit: 60, windowSeconds: 60 },
            { bucket: `games:create:ip:${getClientIp(request)}`, limit: 120, windowSeconds: 60 },
        ]);
        if (limited) return limited;

        const body = await request.json();
        const { quizId } = body;

        if (!quizId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "กรุณาระบุ Quiz" },
                { status: 400 }
            );
        }

        // Verify quiz exists and belongs to user
        const quiz = await prisma.quiz.findUnique({
            where: { id: quizId },
            include: {
                questions: {
                    include: { answers: { orderBy: { order: "asc" } } },
                    orderBy: { order: "asc" },
                },
            },
        });

        if (!quiz) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "ไม่พบ Quiz" },
                { status: 404 }
            );
        }

        if (quiz.userId !== userId && !quiz.isPublished) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "ไม่มีสิทธิ์เริ่มเกมนี้" },
                { status: 403 }
            );
        }

        if (quiz.questions.length === 0) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "Quiz ต้องมีคำถามอย่างน้อย 1 ข้อ" },
                { status: 400 }
            );
        }

        // Generate unique PIN
        let pin = generateGamePin();
        let attempts = 0;
        const maxAttempts = 10;

        while (attempts < maxAttempts) {
            const existing = await prisma.gameSession.findUnique({
                where: { pin },
            });
            if (!existing) break;
            pin = generateGamePin();
            attempts++;
        }

        if (attempts >= maxAttempts) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "ไม่สามารถสร้าง Game PIN ได้" },
                { status: 500 }
            );
        }

        // Create game session
        const [gameSession] = await prisma.$transaction([
            prisma.gameSession.create({
                data: {
                    pin,
                    quizId,
                    hostId: userId,
                    status: "LOBBY",
                },
                include: {
                    quiz: {
                        include: {
                            questions: {
                                include: { answers: { orderBy: { order: "asc" } } },
                                orderBy: { order: "asc" },
                            },
                        },
                    },
                    players: true,
                },
            }),
            prisma.quiz.update({
                where: { id: quizId },
                data: { playCount: { increment: 1 } },
            }),
        ]);

        return NextResponse.json<ApiResponse>(
            { success: true, data: gameSession, message: "สร้าง Game Session สำเร็จ" },
            { status: 201 }
        );
    } catch (error) {
        console.error("Create game error:", error);
        return NextResponse.json<ApiResponse>(
            { success: false, error: "เกิดข้อผิดพลาด" },
            { status: 500 }
        );
    }
}
