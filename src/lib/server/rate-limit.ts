import "server-only";

import { NextResponse } from "next/server";

import prisma from "@/lib/prisma";
import type { ApiResponse } from "@/types";

export interface RateLimitRule {
    bucket: string;
    limit: number;
    windowSeconds: number;
}

export type RateLimitResult =
    | { allowed: true }
    | { allowed: false; retryAfterSeconds: number };

const MAX_KEY_LENGTH = 200;
const CLEANUP_INTERVAL_MS = 10 * 60 * 1000;
let lastCleanupAt = 0;

function normalizeKey(bucket: string): string {
    return bucket.trim().slice(0, MAX_KEY_LENGTH);
}

export function getClientIp(request: Request): string {
    const forwarded = request.headers.get("x-forwarded-for");
    const candidate =
        request.headers.get("cf-connecting-ip") ||
        request.headers.get("x-real-ip") ||
        forwarded?.split(",")[0];
    return (candidate || "unknown").trim().slice(0, 100);
}

function runCleanup(now: Date): void {
    if (now.getTime() - lastCleanupAt < CLEANUP_INTERVAL_MS) return;
    lastCleanupAt = now.getTime();
    const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    void prisma.$executeRaw`
        DELETE FROM "rate_limits" WHERE "resetAt" < ${cutoff}
    `.catch(() => undefined);
}

export async function checkRateLimit(rules: RateLimitRule[]): Promise<RateLimitResult> {
    const now = new Date();

    for (const rule of rules) {
        if (!Number.isFinite(rule.limit) || rule.limit <= 0 || !Number.isFinite(rule.windowSeconds) || rule.windowSeconds <= 0) {
            continue;
        }

        const windowMs = rule.windowSeconds * 1000;
        const windowStart = Math.floor(now.getTime() / windowMs) * windowMs;
        const resetAt = new Date(windowStart + windowMs);
        const key = normalizeKey(`${rule.bucket}:${windowStart}`);

        try {
            const rows = await prisma.$queryRaw<{ count: number }[]>`
                INSERT INTO "rate_limits" ("key", "count", "resetAt")
                VALUES (${key}, 1, ${resetAt})
                ON CONFLICT ("key") DO UPDATE
                SET "count" = "rate_limits"."count" + 1
                RETURNING "count"
            `;
            const count = Number(rows[0]?.count ?? 1);

            if (count > rule.limit) {
                return {
                    allowed: false,
                    retryAfterSeconds: Math.max(1, Math.ceil((resetAt.getTime() - now.getTime()) / 1000)),
                };
            }
        } catch (error) {
            // Do not take the app down if the limiter store is unavailable.
            console.error("[rate-limit] check failed", error);
        }
    }

    runCleanup(now);
    return { allowed: true };
}

export function rateLimitResponse(retryAfterSeconds: number): NextResponse<ApiResponse> {
    return NextResponse.json<ApiResponse>(
        { success: false, error: "มีคำขอมากเกินไป — กรุณารอสักครู่แล้วลองใหม่อีกครั้ง" },
        {
            status: 429,
            headers: {
                "Retry-After": String(retryAfterSeconds),
                "Cache-Control": "no-store",
            },
        }
    );
}

export async function enforceRateLimit(request: Request, rules: RateLimitRule[]): Promise<NextResponse<ApiResponse> | null> {
    const result = await checkRateLimit(rules);
    if (result.allowed) return null;
    return rateLimitResponse(result.retryAfterSeconds);
}
