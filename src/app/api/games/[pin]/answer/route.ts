import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { SubmitAnswerError, submitGameAnswer } from "@/lib/server/submit-game-answer";
import { broadcastGameUpdate } from "@/lib/server/realtime-broadcast";
import { enforceRateLimit, getClientIp } from "@/lib/server/rate-limit";
import type { ApiResponse } from "@/types";

interface RouteParams {
    params: Promise<{ pin: string }>;
}

// POST /api/games/[pin]/answer - Submit an answer
export async function POST(request: NextRequest, { params }: RouteParams) {
    try {
        const { pin } = await params;
        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json<ApiResponse>(
                { success: false, error: "ข้อมูล JSON ไม่ถูกต้อง กรุณาส่งคำตอบอีกครั้ง" },
                { status: 400 }
            );
        }
        const receivedAt = Date.now();
        const playerId =
            body && typeof body === "object" && !Array.isArray(body) &&
            typeof (body as { playerId?: unknown }).playerId === "string"
                ? (body as { playerId: string }).playerId
                : null;

        const limited = await enforceRateLimit(request, [
            { bucket: `answer:player:${playerId ?? getClientIp(request)}`, limit: 120, windowSeconds: 60 },
            { bucket: `answer:ip:${getClientIp(request)}`, limit: 1200, windowSeconds: 60 },
        ]);
        if (limited) return limited;

        const data = await submitGameAnswer(prisma, pin, body, () => receivedAt);
        await broadcastGameUpdate(pin, "answer");
        return NextResponse.json<ApiResponse>({ success: true, data });
    } catch (error) {
        if (error instanceof SubmitAnswerError) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: error.message },
                { status: error.status }
            );
        }
        console.error("Submit answer error:", error);
        return NextResponse.json<ApiResponse>(
            { success: false, error: "บันทึกคำตอบไม่สำเร็จ กรุณาลองส่งคำตอบเดิมอีกครั้ง" },
            { status: 500 }
        );
    }
}
