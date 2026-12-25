/**
 * Jembatan realtime antara route handler Next.js dan WebSocket server
 * (server.mjs) yang berjalan di proses & port yang sama.
 */
type ChatBroadcastPayload = { userIds: string[]; event: unknown };
type ChatBroadcastFn = (payload: ChatBroadcastPayload) => void;

export function broadcastChat(userIds: string[], event: unknown): void {
  const fn = (globalThis as { __terasChatBroadcast?: ChatBroadcastFn }).__terasChatBroadcast;
  if (typeof fn !== "function") return;
  try {
    fn({ userIds: Array.from(new Set(userIds.filter(Boolean))), event });
  } catch (error) {
    console.error("[TerasUsaha] Gagal broadcast chat:", error);
  }
}
