import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getUserIdFromToken as getUserFromToken } from "@/lib/server/session";
import { enforceRateLimit, getClientIp } from "@/lib/server/rate-limit";
import type { ApiResponse } from "@/types";

interface RouteParams {
    params: Promise<{ pin: string }>;
}

// POST /api/games/[pin]/host - Record that the host page is still connected.
export async function POST(request: NextRequest, { params }: RouteParams) {
    void request;
    try {
        const userId = await getUserFromToken();
        const { pin } = await params;
        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "กรุณาเข้าสู่ระบบ" },
                { status: 401 }
            );
        }

        const limited = await enforceRateLimit(request, [
            { bucket: `host-heartbeat:user:${userId}:pin:${pin}`, limit: 60, windowSeconds: 60 },
        ]);
        if (limited) return limited;

        const result = await prisma.gameSession.updateMany({
            where: { pin, hostId: userId, status: { not: "FINISHED" } },
            data: { lastHeartbeatAt: new Date() },
        });

        if (result.count === 0) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "ไม่พบห้องที่กำลังเปิดอยู่" },
                { status: 404 }
            );
        }

        return NextResponse.json<ApiResponse>({ success: true });
    } catch (error) {
        console.error("Host heartbeat error:", error);
        return NextResponse.json<ApiResponse>(
            { success: false, error: "บันทึกสถานะ Host ไม่สำเร็จ" },
            { status: 500 }
        );
    }
}

// GET /api/games/[pin]/host - Get game data with answers for host
export async function GET(request: NextRequest, { params }: RouteParams) {
    try {
        const userId = await getUserFromToken();
        const { pin } = await params;

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "กรุณาเข้าสู่ระบบ" },
                { status: 401 }
            );
        }

        const limited = await enforceRateLimit(request, [
            { bucket: `host-state:user:${userId}`, limit: 300, windowSeconds: 60 },
            { bucket: `host-state:ip:${getClientIp(request)}`, limit: 600, windowSeconds: 60 },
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
                                        isCorrect: true, // Include isCorrect for host
                                        color: true,
                                        order: true,
                                    },
                                    orderBy: { order: "asc" },
                                },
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

        // Verify user is the host
        if (gameSession.hostId !== userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "คุณไม่ใช่ Host ของเกมนี้" },
                { status: 403 }
            );
        }

        return NextResponse.json<ApiResponse>({
            success: true,
            data: gameSession,
        });
    } catch (error) {
        console.error("Get host game error:", error);
        return NextResponse.json<ApiResponse>(
            { success: false, error: "เกิดข้อผิดพลาด" },
            { status: 500 }
        );
    }
}
