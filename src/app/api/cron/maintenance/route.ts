import { NextResponse, type NextRequest } from "next/server";
import { runMaintenance } from "@/services/maintenance.service";

export const dynamic = "force-dynamic";

function authorize(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("x-cron-secret");
  const bearer = request.headers.get("authorization");
  return header === secret || bearer === `Bearer ${secret}`;
}

async function handle(request: NextRequest) {
  if (!process.env.CRON_SECRET?.trim()) {
    return NextResponse.json(
      { ok: false, code: "CRON_NOT_CONFIGURED", error: "CRON_SECRET belum dikonfigurasi di environment server." },
      { status: 503 },
    );
  }
  if (!authorize(request)) {
    return NextResponse.json({ ok: false, error: "Tidak diizinkan." }, { status: 401 });
  }
  runMaintenance(true);
  return NextResponse.json({ ok: true, message: "Maintenance selesai dijalankan.", ranAt: new Date().toISOString() });
}

export async function GET(request: NextRequest) {
  return handle(request);
}

export async function POST(request: NextRequest) {
  return handle(request);
}
