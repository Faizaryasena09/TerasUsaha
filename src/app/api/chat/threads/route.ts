import { NextResponse } from "next/server";
import { getActionUser } from "@/lib/auth/session";
import { listChatThreads } from "@/services/chat.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getActionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  try {
    return NextResponse.json({ ok: true, threads: listChatThreads(user.id) });
  } catch (error) {
    console.error("[TerasUsaha] Gagal memuat daftar chat:", error);
    return NextResponse.json({ ok: false, error: "Gagal memuat daftar percakapan." }, { status: 500 });
  }
}
