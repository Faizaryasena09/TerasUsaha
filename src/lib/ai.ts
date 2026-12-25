import { getDb, transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import { getPlanLimits } from "@/config/business";
import { localDateKey } from "@/lib/format";
import { getOne } from "@/services/ledger.service";
import type { User } from "@/types/models";

const AI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-flash-latest";
/** Model cadangan bila model utama tidak tersedia untuk kunci API ini. */
function modelCandidates(): string[] {
  const list = [AI_MODEL, "gemini-flash-latest", "gemini-2.5-flash"];
  return Array.from(new Set(list.filter(Boolean)));
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function getAiUsage(user: User): { used: number; limit: number; remaining: number; plan: string } {
  const limit = getPlanLimits(user).aiDailyLimit;
  const today = localDateKey(new Date());
  const used = user.aiUsageDate === today ? user.aiUsageCount : 0;
  return { used, limit, remaining: Math.max(0, limit - used), plan: getPlanLimits(user).plan };
}

/** Memesan satu kuota pemakaian AI (dikembalikan bila panggilan Gemini gagal). */
function reserveQuota(userId: string): { limit: number } {
  return transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId);
    if (!user) throw new AppError("USER_NOT_FOUND", "Pengguna tidak ditemukan.", 404);
    const limit = getPlanLimits(user).aiDailyLimit;
    const today = localDateKey(new Date());
    const used = user.aiUsageDate === today ? user.aiUsageCount : 0;
    if (used >= limit) {
      throw new AppError(
        "AI_QUOTA_EXCEEDED",
        `Kuota AI Koki hari ini sudah habis (${limit} kali untuk paket ${getPlanLimits(user).plan === "reguler" ? "Reguler" : getPlanLimits(user).plan === "plus" ? "Plus" : "Go"}). Coba lagi besok atau upgrade paket.`,
      );
    }
    db.prepare("UPDATE users SET aiUsageDate = ?, aiUsageCount = ?, updatedAt = ? WHERE id = ?").run(
      today,
      used + 1,
      new Date().toISOString(),
      userId,
    );
    return { limit };
  });
}

function releaseQuota(userId: string): void {
  try {
    const db = getDb();
    const today = localDateKey(new Date());
    db.prepare(
      "UPDATE users SET aiUsageCount = MAX(0, aiUsageCount - 1) WHERE id = ? AND aiUsageDate = ?",
    ).run(userId, today);
  } catch {
    // abaikan kegagalan pelepasan kuota
  }
}

async function requestGemini(model: string, key: string, system: string, prompt: string): Promise<Response> {
  try {
    return await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.75, maxOutputTokens: 800, topP: 0.9 },
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );
  } catch (error) {
    console.error("[TerasUsaha] Gemini network error:", error);
    throw new AppError("AI_PROVIDER_ERROR", "AI Koki sedang tidak dapat dihubungi. Coba lagi beberapa saat.", 502);
  }
}

async function callGemini(system: string, prompt: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new AppError("AI_NOT_CONFIGURED", "AI Koki belum dikonfigurasi. Isi GEMINI_API_KEY di environment server untuk mengaktifkannya.", 503);

  let res: Response | null = null;
  let lastError: AppError | null = null;
  for (const model of modelCandidates()) {
    const candidate = await requestGemini(model, key, system, prompt);
    if (candidate.ok) {
      res = candidate;
      break;
    }
    const body = await candidate.text().catch(() => "");
    console.error("[TerasUsaha] Gemini error:", model, candidate.status, body.slice(0, 300));
    if (candidate.status === 429) {
      throw new AppError("AI_RATE_LIMITED", "Layanan AI sedang sibuk (rate limit). Coba lagi sebentar.", 429);
    }
    // 404/400 untuk model tertentu: coba model cadangan sebelum menyerah.
    if (candidate.status === 404 || candidate.status === 400) {
      lastError = new AppError("AI_PROVIDER_ERROR", "AI Koki gagal memberikan jawaban. Coba lagi beberapa saat.", 502);
      continue;
    }
    throw new AppError("AI_PROVIDER_ERROR", "AI Koki gagal memberikan jawaban. Coba lagi beberapa saat.", 502);
  }
  if (!res) throw lastError ?? new AppError("AI_PROVIDER_ERROR", "AI Koki gagal memberikan jawaban. Coba lagi beberapa saat.", 502);

  const json = (await res.json().catch(() => null)) as {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  } | null;
  if (!json) throw new AppError("AI_PROVIDER_ERROR", "Jawaban AI Koki tidak dapat dibaca. Coba lagi.", 502);
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  if (!text) {
    if (json.promptFeedback?.blockReason) {
      throw new AppError("AI_BLOCKED", "Permintaan ditolak oleh filter keamanan AI. Ubah kata-kata lalu coba lagi.");
    }
    throw new AppError("AI_EMPTY", "AI Koki tidak memberikan jawaban. Coba lagi.");
  }
  return text;
}

/** Menjalankan panggilan AI dengan kuota harian per pengguna (hanya terpakai bila sukses). */
export async function runAi(userId: string, system: string, prompt: string): Promise<{ text: string; usage: { used: number; limit: number; remaining: number } }> {
  if (!isAiConfigured()) {
    throw new AppError("AI_NOT_CONFIGURED", "AI Koki belum dikonfigurasi. Isi GEMINI_API_KEY di environment server untuk mengaktifkannya.", 503);
  }
  const { limit } = reserveQuota(userId);
  try {
    const text = await callGemini(system, prompt);
    const user = getOne<User>(getDb(), "SELECT * FROM users WHERE id = ?", userId);
    const usage = user ? getAiUsage(user) : { used: 1, limit, remaining: limit - 1, plan: "reguler" };
    return { text, usage: { used: usage.used, limit: usage.limit, remaining: usage.remaining } };
  } catch (error) {
    releaseQuota(userId);
    throw error;
  }
}
