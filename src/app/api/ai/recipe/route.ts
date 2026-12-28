import { NextResponse, type NextRequest } from "next/server";
import { getActionUser } from "@/lib/auth/session";
import { isAppError } from "@/lib/errors";
import { isAiConfigured, runAi } from "@/lib/ai";
import { listProducts } from "@/services/catalog.service";
import { formatRupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `Kamu adalah "TerasAI", asisten resep praktis untuk masakan rumahan Indonesia.
Jawab dalam bahasa Indonesia yang jelas dan terstruktur.
Aturan format:
- Jangan gunakan markdown seperti **, *, #, atau backtick.
- Gunakan label baris biasa (Nama resep:, Waktu & porsi:, Bahan:, Langkah:, Variasi:).
- Gunakan nomor untuk langkah.
- Gunakan tanda "- " untuk daftar bahan.
Jangan mengarang data toko. Bila menyebut bahan yang dijual di TerasUsaha, gunakan hanya data katalog yang diberikan.`;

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
    const body = (await request.json().catch(() => ({}))) as { ingredients?: unknown };
    const ingredients = String(body.ingredients ?? "").trim().slice(0, 300);
    if (ingredients.length < 3) {
      return NextResponse.json({ ok: false, code: "VALIDATION_ERROR", error: "Tuliskan bahan yang Anda punya (minimal 3 karakter)." }, { status: 400 });
    }

    const produce = listProducts({ categorySlug: "sayur-bahan-segar", availableOnly: true, limit: 8 }).items;
    const context = produce.length
      ? `\n\nBahan segar yang tersedia di katalog TerasUsaha (boleh disarankan sebagai tambahan bila relevan):\n${produce
          .map((p) => `- ${p.name} | ${formatRupiah(p.price)} | ${p.storeName}`)
          .join("\n")}`
      : "";
    const prompt = `Buatkan satu ide resep rumahan yang bisa dibuat dari bahan berikut: ${ingredients}.${context}
Sebutkan bila ada bahan pokok tambahan yang umum ada di dapur. Akhiri dengan saran singkat cara berbelanja hemat di TerasUsaha.`;

    const result = await runAi(user.id, SYSTEM_PROMPT, prompt);
    return NextResponse.json({ ok: true, text: result.text, usage: result.usage });
  } catch (error) {
    if (isAppError(error)) return NextResponse.json({ ok: false, code: error.code, error: error.message }, { status: error.status });
    console.error("[TerasUsaha] AI recipe error:", error);
    return NextResponse.json({ ok: false, error: "TerasAI gagal membuat ide resep." }, { status: 500 });
  }
}
