import { NextResponse } from "next/server";
import { getActionUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** Identitas pengguna untuk autentikasi upgrade WebSocket (cookie sesi). */
export async function GET() {
  const user = await getActionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  return NextResponse.json({ ok: true, user: { id: user.id, name: user.name, role: user.role } });
}
