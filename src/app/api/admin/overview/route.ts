import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAdminUser } from "@/lib/server/admin-auth";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import type { ApiResponse } from "@/types";

export async function GET(request: NextRequest) {
    const admin = await getAdminUser();
    if (!admin) {
        return NextResponse.json<ApiResponse>(
            { success: false, error: "ไม่มีสิทธิ์เข้าถึงส่วนผู้ดูแล" },
            { status: 403 }
        );
    }

    const limited = await enforceRateLimit(request, [
        { bucket: `admin:overview:${admin.id}`, limit: 120, windowSeconds: 60 },
    ]);
    if (limited) return limited;

    try {
        const activeStatuses = ["LOBBY", "PLAYING", "QUESTION", "SHOWING_ANSWER", "LEADERBOARD"] as const;
        const staleBefore = new Date(Date.now() - 60_000);

        // A host sends a heartbeat every 15 seconds. Four missed heartbeats
        // means the room is abandoned, so close it before calculating stats.
        await prisma.gameSession.updateMany({
            where: {
                status: { in: [...activeStatuses] },
                lastHeartbeatAt: { lt: staleBefore },
            },
            data: { status: "FINISHED", endedAt: new Date() },
        });

        const [usersCount, quizzesCount, sessionsCount, playersCount, activeSessions, users, quizzes, sessions] =
            await Promise.all([
                prisma.user.count(),
                prisma.quiz.count(),
                prisma.gameSession.count(),
                prisma.player.count(),
                prisma.gameSession.count({ where: { status: { in: [...activeStatuses] } } }),
                prisma.user.findMany({
                    orderBy: { createdAt: "desc" },
                    take: 50,
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        createdAt: true,
                        _count: { select: { quizzes: true, gameSessions: true } },
                    },
                }),
                prisma.quiz.findMany({
                    orderBy: { createdAt: "desc" },
                    take: 50,
                    select: {
                        id: true,
                        title: true,
                        createdAt: true,
                        user: { select: { name: true, email: true } },
                        _count: { select: { questions: true, gameSessions: true } },
                    },
                }),
                prisma.gameSession.findMany({
                    orderBy: { createdAt: "desc" },
                    take: 50,
                    select: {
                        id: true,
                        pin: true,
                        status: true,
                        createdAt: true,
                        endedAt: true,
                        host: { select: { name: true, email: true } },
                        quiz: { select: { title: true } },
                        _count: { select: { players: true } },
                    },
                }),
            ]);

        return NextResponse.json({
            success: true,
            data: {
                stats: {
                    users: usersCount,
                    quizzes: quizzesCount,
                    sessions: sessionsCount,
                    players: playersCount,
                    activeSessions,
                },
                users,
                quizzes,
                sessions,
            },
        });
    } catch (error) {
        console.error("Admin overview error:", error);
        return NextResponse.json<ApiResponse>(
            { success: false, error: "โหลดข้อมูลผู้ดูแลไม่สำเร็จ" },
            { status: 500 }
        );
    }
}
