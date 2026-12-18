import "server-only";

import { cookies } from "next/headers";
import { jwtVerify } from "jose";

import { getJwtSecret } from "@/lib/jwt-secret";

export async function getUserIdFromToken(): Promise<string | null> {
    const token = (await cookies()).get("auth-token")?.value;
    if (!token) return null;

    try {
        const { payload } = await jwtVerify(token, getJwtSecret());
        return typeof payload.id === "string" && payload.id.length > 0 ? payload.id : null;
    } catch {
        return null;
    }
}
