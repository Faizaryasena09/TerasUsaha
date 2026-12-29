import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { getDb, nowIso } from "@/lib/db/connection";

export const dynamic = "force-dynamic";

const BODY = z.object({
  slot: z.number().int().min(1).max(3),
  data: z.looseObject({ money: z.number(), inv: z.record(z.string(), z.number()) }),
});

const belumMasuk = () => NextResponse.json({ error: "Sesi berakhir. Silakan masuk lagi." }, { status: 401 });

/** Data simpan permainan milik pengguna yang sedang masuk. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return belumMasuk();

  const rows = getDb().prepare("SELECT slot, data, updatedAt FROM game_saves WHERE userId = ?").all(user.id) as {
    slot: number;
    data: string;
    updatedAt: string;
  }[];
  const saves = Object.fromEntries(
    rows.map((r) => [String(r.slot), { data: JSON.parse(r.data), updatedAt: Date.parse(r.updatedAt) / 1000 }]),
  );
  return NextResponse.json({ name: user.name, saves });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return belumMasuk();

  const text = await request.text();
  if (text.length > 100_000) return NextResponse.json({ error: "Data simpan terlalu besar." }, { status: 413 });

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Data simpan tidak valid." }, { status: 400 });
  }
  const parsed = BODY.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "Data simpan tidak valid." }, { status: 400 });

  getDb()
    .prepare(
      `INSERT INTO game_saves (userId, slot, data, updatedAt) VALUES (?, ?, ?, ?)
       ON CONFLICT (userId, slot) DO UPDATE SET data = excluded.data, updatedAt = excluded.updatedAt`,
    )
    .run(user.id, parsed.data.slot, JSON.stringify(parsed.data.data), nowIso());
  return NextResponse.json({ ok: true });
}
