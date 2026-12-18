"use client";

import { useEffect, useRef, useState } from "react";

import { getRealtimeClient } from "@/lib/supabase-client";
import {
    GAME_REALTIME_EVENT,
    gameRealtimeTopic,
    type GameRealtimePayload,
    type GameRealtimeReason,
} from "@/lib/realtime-events";

export function useGameRealtime({
    pin,
    onUpdate,
    enabled = true,
}: {
    pin: string;
    onUpdate: (reason: GameRealtimeReason) => void;
    enabled?: boolean;
}): boolean {
    const [isConnected, setIsConnected] = useState(false);
    const onUpdateRef = useRef(onUpdate);

    useEffect(() => {
        onUpdateRef.current = onUpdate;
    }, [onUpdate]);

    useEffect(() => {
        if (!enabled || !pin) return;

        const supabase = getRealtimeClient();
        if (!supabase) return;

        let timer: ReturnType<typeof setTimeout> | null = null;
        const schedule = (reason: GameRealtimeReason) => {
            if (timer) clearTimeout(timer);
            timer = setTimeout(() => {
                timer = null;
                onUpdateRef.current(reason);
            }, 60);
        };

        const channel = supabase
            .channel(gameRealtimeTopic(pin))
            .on("broadcast", { event: GAME_REALTIME_EVENT }, (message) => {
                const reason = (message.payload as Partial<GameRealtimePayload> | null)?.reason ?? "sync";
                schedule(reason);
            })
            .subscribe((status) => {
                const connected = status === "SUBSCRIBED";
                setIsConnected(connected);
                if (connected) schedule("reconnected");
            });

        return () => {
            if (timer) clearTimeout(timer);
            setIsConnected(false);
            void supabase.removeChannel(channel);
        };
    }, [enabled, pin]);

    return isConnected;
}
