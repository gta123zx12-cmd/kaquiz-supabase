import "server-only";

import prisma from "@/lib/prisma";
import { getUserIdFromToken } from "@/lib/server/session";

function adminEmails(): Set<string> {
    return new Set(
        (process.env.ADMIN_EMAILS || "")
            .split(",")
            .map((email) => email.trim().toLowerCase())
            .filter(Boolean)
    );
}

export function isAdminEmail(email: string): boolean {
    return adminEmails().has(email.trim().toLowerCase());
}

export async function getAdminUser() {
    const userId = await getUserIdFromToken();
    if (!userId) return null;

    try {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, email: true, name: true },
        });

        return user && isAdminEmail(user.email) ? user : null;
    } catch {
        return null;
    }
}
