import { NextResponse } from "next/server";
import { getActionUser } from "@/lib/auth/session";
import { AI_MODEL, getAiUsage, isAiConfigured } from "@/lib/ai";
import { getDb } from "@/lib/db/connection";
import { getOne } from "@/services/ledger.service";
import type { User } from "@/types/models";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getActionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const fresh = getOne<User>(getDb(), "SELECT * FROM users WHERE id = ?", user.id);
  if (!fresh) return NextResponse.json({ ok: false, error: "Pengguna tidak ditemukan." }, { status: 404 });
  return NextResponse.json({
    ok: true,
    configured: isAiConfigured(),
    model: AI_MODEL,
    usage: getAiUsage(fresh),
    note: isAiConfigured()
      ? "AI Koki aktif menggunakan Gemini (server-side)."
      : "AI Koki belum dikonfigurasi. Isi GEMINI_API_KEY di environment server.",
  });
}
