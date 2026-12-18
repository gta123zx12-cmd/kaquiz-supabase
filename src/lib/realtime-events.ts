export const GAME_REALTIME_EVENT = "game:update";

export type GameRealtimeReason =
    | "session"
    | "player_joined"
    | "answer"
    | "reconnected"
    | "sync";

export interface GameRealtimePayload {
    reason: GameRealtimeReason;
}

export function gameRealtimeTopic(pin: string): string {
    return `game:${pin}`;
}
