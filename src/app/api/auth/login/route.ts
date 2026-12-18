import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/validations/auth";
import type { ApiResponse, AuthUser } from "@/types";
import { SignJWT } from "jose";
import { getJwtSecret } from "@/lib/jwt-secret";
import { cookies } from "next/headers";
import { isAdminEmail } from "@/lib/server/admin-auth";
import { enforceRateLimit, getClientIp } from "@/lib/server/rate-limit";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();

        // Validate input
        const result = loginSchema.safeParse(body);
        if (!result.success) {
            return NextResponse.json<ApiResponse>(
                {
                    success: false,
                    error: result.error.issues[0].message,
                },
                { status: 400 }
            );
        }

        const { email, password } = result.data;

        const limited = await enforceRateLimit(request, [
            { bucket: `login:ip:${getClientIp(request)}`, limit: 30, windowSeconds: 900 },
            { bucket: `login:email:${email.toLowerCase()}`, limit: 10, windowSeconds: 900 },
        ]);
        if (limited) return limited;

        // Find user
        const user = await prisma.user.findUnique({
            where: { email },
        });

        if (!user) {
            return NextResponse.json<ApiResponse>(
                {
                    success: false,
                    error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
                },
                { status: 401 }
            );
        }

        // Verify password
        const isValid = await verifyPassword(password, user.password);

        if (!isValid) {
            return NextResponse.json<ApiResponse>(
                {
                    success: false,
                    error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
                },
                { status: 401 }
            );
        }

        // Create JWT token
        const token = await new SignJWT({
            id: user.id,
            email: user.email,
            name: user.name,
        })
            .setProtectedHeader({ alg: "HS256" })
            .setIssuedAt()
            .setExpirationTime("30d")
            .sign(getJwtSecret());

        // Set cookie
        const cookieStore = await cookies();
        cookieStore.set("auth-token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24 * 30, // 30 days
            path: "/",
        });

        const authUser: AuthUser = {
            id: user.id,
            email: user.email,
            name: user.name,
            avatar: user.avatar,
            isAdmin: isAdminEmail(user.email),
        };

        return NextResponse.json<ApiResponse<AuthUser>>({
            success: true,
            data: authUser,
            message: "เข้าสู่ระบบสำเร็จ",
        });
    } catch (error) {
        console.error("Login error:", error);
        return NextResponse.json<ApiResponse>(
            {
                success: false,
                error: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง",
            },
            { status: 500 }
        );
    }
}
