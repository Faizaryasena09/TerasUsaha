import { NextResponse, type NextRequest } from "next/server";
import { getActionUser } from "@/lib/auth/session";
import { isAppError } from "@/lib/errors";
import { isAiConfigured, runAi } from "@/lib/ai";
import { listProducts } from "@/services/catalog.service";
import { formatRupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `Kamu adalah "TerasAI", asisten kuliner ramah untuk pelanggan dan pelaku UMKM Indonesia.
Jawab selalu dalam bahasa Indonesia yang hangat dan ringkas.
Aturan format:
- Jangan gunakan markdown seperti **, *, #, atau backtick.
- Gunakan nomor (1. 2. 3.) untuk rekomendasi.
- Gunakan tanda "- " hanya untuk detail di dalam rekomendasi.
- Tulis nama menu apa adanya tanpa tanda bintang.
Jangan mengarang nama toko atau harga di luar data yang diberikan. Jangan memberikan klaim medis.
Selalu akhiri dengan ajakan singkat untuk berbelanja di TerasUsaha.`;

export async function POST(request: NextRequest) {
  try {
    const user = await getActionUser();
    if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    if (!isAiConfigured()) {
      return NextResponse.json(
        { ok: false, code: "AI_NOT_CONFIGURED", error: "TerasAI belum dikonfigurasi. Isi GEMINI_API_KEY di environment server untuk mengaktifkannya." },
        { status: 503 },
      );
    }
    const body = (await request.json().catch(() => ({}))) as {
      budget?: unknown;
      preference?: unknown;
      note?: unknown;
    };
    const budget = Math.max(0, Math.min(2_000_000, Math.floor(Number(body.budget) || 0)));
    const preference = String(body.preference ?? "").trim().slice(0, 120);
    const note = String(body.note ?? "").trim().slice(0, 200);

    const catalog = listProducts({ availableOnly: true, sort: "populer", limit: 14 }).items;
    if (catalog.length === 0) {
      return NextResponse.json({ ok: false, error: "Belum ada produk tersedia untuk direkomendasikan." }, { status: 400 });
    }
    const menuLines = catalog
      .map((p) => `- ${p.name} | ${formatRupiah(p.price)} | ${p.storeName} | ${p.categoryName} | ${p.storeIsClosed ? "toko tutup" : "toko buka"}`)
      .join("\n");
    const prompt = `Berikan 3 sampai 4 rekomendasi menu dari katalog berikut untuk pengguna dengan preferensi "${preference || "bebas"}"${budget > 0 ? ` dan budget sekitar ${formatRupiah(budget)}` : ""}${note ? `. Catatan tambahan: ${note}` : ""}.
Untuk setiap rekomendasi tuliskan: nama menu, perkiraan harga, alasan singkat, dan kombinasi tambahan bila budget memungkinkan. Setelah itu berikan satu tip hemat.
Jangan gunakan tanda bintang markdown.

Katalog tersedia:
${menuLines}`;

    const result = await runAi(user.id, SYSTEM_PROMPT, prompt);
    return NextResponse.json({ ok: true, text: result.text, usage: result.usage });
  } catch (error) {
    if (isAppError(error)) return NextResponse.json({ ok: false, code: error.code, error: error.message }, { status: error.status });
    console.error("[TerasUsaha] AI recommend error:", error);
    return NextResponse.json({ ok: false, error: "TerasAI gagal memberikan rekomendasi." }, { status: 500 });
  }
}
