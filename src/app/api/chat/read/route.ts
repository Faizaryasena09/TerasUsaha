import { NextResponse, type NextRequest } from "next/server";
import { getActionUser } from "@/lib/auth/session";
import { broadcastChat } from "@/lib/chat-broadcast";
import { isAppError } from "@/lib/errors";
import { markChatRead } from "@/services/chat.service";

export const dynamic = "force-dynamic";

/** Tandai pesan dari lawan bicara sebagai dibaca saat chat sedang terbuka. */
export async function POST(request: NextRequest) {
  const user = await getActionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  try {
    const body = (await request.json().catch(() => ({}))) as { with?: unknown };
    const otherId = String(body.with ?? "").trim();
    const result = markChatRead(user.id, otherId);
    if (result.threadId && result.changed > 0) {
      broadcastChat([result.otherId], { type: "read", threadId: result.threadId, by: user.id });
    }
    return NextResponse.json({ ok: true, threadId: result.threadId, changed: result.changed });
  } catch (error) {
    if (isAppError(error)) return NextResponse.json({ ok: false, code: error.code, error: error.message }, { status: error.status });
    console.error("[TerasUsaha] Gagal menandai chat dibaca:", error);
    return NextResponse.json({ ok: false, error: "Gagal memperbarui status baca." }, { status: 500 });
  }
}
