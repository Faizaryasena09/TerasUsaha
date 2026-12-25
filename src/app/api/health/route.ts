import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/connection";
import { getOne } from "@/services/ledger.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const userCount = getOne<{ c: number }>(db, "SELECT COUNT(*) AS c FROM users")?.c ?? 0;
    return NextResponse.json({
      ok: true,
      service: "terasusaha",
      database: "ok",
      seeded: userCount > 0,
      time: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[TerasUsaha] health error:", error);
    return NextResponse.json({ ok: false, service: "terasusaha", database: "error" }, { status: 500 });
  }
}
