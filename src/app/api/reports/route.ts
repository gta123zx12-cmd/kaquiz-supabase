import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getUserIdFromToken as getUserFromToken } from "@/lib/server/session";
import type { ApiResponse } from "@/types";

// GET /api/reports - Get all game sessions for current user
export async function GET() {
    try {
        const userId = await getUserFromToken();

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "กรุณาเข้าสู่ระบบ" },
                { status: 401 }
            );
        }

        const sessions = await prisma.gameSession.findMany({
            where: { hostId: userId },
            include: {
                quiz: {
                    select: { title: true },
                },
                _count: {
                    select: { players: true },
                },
            },
            orderBy: { createdAt: "desc" },
        });

        return NextResponse.json<ApiResponse>({
            success: true,
            data: sessions,
        });
    } catch (error) {
        console.error("Get reports error:", error);
        return NextResponse.json<ApiResponse>(
            { success: false, error: "เกิดข้อผิดพลาด" },
            { status: 500 }
        );
    }
}
