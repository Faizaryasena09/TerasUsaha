import { NextResponse } from "next/server";
import { getActionUser } from "@/lib/auth/session";
import { getAiUsage, isAiConfigured } from "@/lib/ai";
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
    usage: getAiUsage(fresh),
    note: isAiConfigured()
      ? "TerasAI aktif dan siap digunakan."
      : "TerasAI belum aktif di lingkungan ini.",
  });
}
