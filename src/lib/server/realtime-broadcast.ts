import "server-only";

import {
    GAME_REALTIME_EVENT,
    gameRealtimeTopic,
    type GameRealtimeReason,
} from "@/lib/realtime-events";

export async function broadcastGameUpdate(pin: string, reason: GameRealtimeReason): Promise<void> {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (!url || !key) return;

    try {
        const response = await fetch(`${url}/realtime/v1/api/broadcast`, {
            method: "POST",
            headers: {
                apikey: key,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                messages: [
                    {
                        topic: gameRealtimeTopic(pin),
                        event: GAME_REALTIME_EVENT,
                        payload: { reason },
                    },
                ],
            }),
            cache: "no-store",
            signal: AbortSignal.timeout(2000),
        });

        if (!response.ok) {
            console.error(`[realtime] broadcast failed for room ${pin}: ${response.status}`);
        }
    } catch (error) {
        console.error(`[realtime] broadcast error for room ${pin}`, error);
    }
}
