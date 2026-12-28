import { NextResponse, type NextRequest } from "next/server";
import { getActionUser } from "@/lib/auth/session";
import { broadcastChat } from "@/lib/chat-broadcast";
import { isAppError } from "@/lib/errors";
import { getChatMessages, sendChatMessage } from "@/services/chat.service";

export const dynamic = "force-dynamic";

/** Riwayat pesan dengan satu pengguna: GET /api/chat/messages?with=<userId> */
export async function GET(request: NextRequest) {
  const user = await getActionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  try {
    const otherId = String(request.nextUrl.searchParams.get("with") ?? "").trim();
    const result = getChatMessages(user.id, otherId);
    if (result.threadId && result.readCount > 0) {
      broadcastChat([result.other.id], { type: "read", threadId: result.threadId, by: user.id });
    }
    return NextResponse.json({
      ok: true,
      threadId: result.threadId,
      other: result.other,
      messages: result.messages,
    });
  } catch (error) {
    if (isAppError(error)) return NextResponse.json({ ok: false, code: error.code, error: error.message }, { status: error.status });
    console.error("[TerasUsaha] Gagal memuat pesan chat:", error);
    return NextResponse.json({ ok: false, error: "Gagal memuat pesan." }, { status: 500 });
  }
}

/** Kirim pesan (teks/gambar/file/lokasi). */
export async function POST(request: NextRequest) {
  const user = await getActionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  try {
    const body = (await request.json().catch(() => ({}))) as any;
    const to = String(body.to ?? "").trim();
    const result = sendChatMessage(user.id, to, {
      body: body.body,
      kind: body.kind,
      fileUrl: body.fileUrl,
      fileName: body.fileName,
      fileMime: body.fileMime,
      fileSize: body.fileSize,
      lat: body.lat,
      lon: body.lon,
      clientId: typeof body.clientId === "string" ? body.clientId : undefined,
      replyToId: typeof body.replyToId === "string" ? body.replyToId : undefined,
    });
    broadcastChat([result.senderId, result.recipientId], {
      type: "message",
      message: result.message,
      threadId: result.threadId,
      senderId: result.senderId,
      recipientId: result.recipientId,
      clientId: result.clientId ?? null,
    });
    return NextResponse.json({ ok: true, message: result.message, threadId: result.threadId });
  } catch (error) {
    if (isAppError(error)) return NextResponse.json({ ok: false, code: error.code, error: error.message }, { status: error.status });
    console.error("[TerasUsaha] Gagal mengirim pesan chat:", error);
    return NextResponse.json({ ok: false, error: "Pesan gagal dikirim." }, { status: 500 });
  }
}
