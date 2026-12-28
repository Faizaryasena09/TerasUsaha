"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChefHat, Loader2, Send, UtensilsCrossed } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { RupiahInput } from "@/components/ui/rupiah-input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { SafeUser } from "@/types/models";

export const OPEN_AI_EVENT = "teras:open-ai";

type AiUsage = { used: number; limit: number; remaining: number; plan?: string };
type AiStatus = { configured: boolean; usage: AiUsage; note: string };

function cleanAiText(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*[-*_]{3,}\s*$/gm, "")
    .trim();
}

function AiAnswer({ text }: { text: string }) {
  const lines = cleanAiText(text).split("\n");
  const blocks: Array<{ type: "p" | "ul" | "ol"; items: string[] }> = [];
  for (const raw of lines) {
    const line = raw.trimEnd();
    const trimmed = line.trim();
    if (!trimmed) {
      if (blocks.length && blocks[blocks.length - 1].items.length) blocks.push({ type: "p", items: [] });
      continue;
    }
    const bullet = trimmed.match(/^[-*•]\s+(.*)$/);
    const numbered = trimmed.match(/^\d+[.)]\s+(.*)$/);
    if (bullet) {
      const last = blocks[blocks.length - 1];
      if (last?.type === "ul") last.items.push(bullet[1]);
      else blocks.push({ type: "ul", items: [bullet[1]] });
    } else if (numbered) {
      const last = blocks[blocks.length - 1];
      if (last?.type === "ol") last.items.push(numbered[1]);
      else blocks.push({ type: "ol", items: [numbered[1]] });
    } else {
      const last = blocks[blocks.length - 1];
      if (last?.type === "p" && last.items.length && !trimmed.endsWith(":")) {
        last.items.push(trimmed);
      } else {
        blocks.push({ type: "p", items: [trimmed] });
      }
    }
  }

  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-ink">
      {blocks.filter((b) => b.items.length).map((block, i) => {
        if (block.type === "ul") {
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-primary/70">
              {block.items.map((item, j) => <li key={j}>{item}</li>)}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={i} className="list-decimal space-y-1.5 pl-5 marker:font-medium marker:text-primary">
              {block.items.map((item, j) => <li key={j}>{item}</li>)}
            </ol>
          );
        }
        return block.items.map((item, j) => <p key={`${i}-${j}`}>{item}</p>);
      })}
    </div>
  );
}

export function AiLauncher({ user }: { user: SafeUser | null }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [mode, setMode] = useState<"recommend" | "recipe">("recommend");
  const [budget, setBudget] = useState("");
  const [preference, setPreference] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [usage, setUsage] = useState<AiUsage | null>(null);

  const loadStatus = useCallback(async () => {
    if (!user) return;
    setLoadingStatus(true);
    try {
      const res = await fetch("/api/ai/status", { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean } & Partial<AiStatus>;
      if (json.ok) {
        setStatus(json as AiStatus);
        setUsage(json.usage ?? null);
      }
    } catch {
      setStatus(null);
    } finally {
      setLoadingStatus(false);
    }
  }, [user]);

  const openModal = useCallback(() => {
    setOpen(true);
    setError("");
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    const handler = () => openModal();
    window.addEventListener(OPEN_AI_EVENT, handler);
    return () => window.removeEventListener(OPEN_AI_EVENT, handler);
  }, [openModal]);

  async function submit() {
    setError("");
    setAnswer("");
    if (mode === "recipe" && ingredients.trim().length < 3) {
      setError("Tuliskan bahan yang Anda punya terlebih dahulu.");
      return;
    }
    setLoading(true);
    try {
      const endpoint = mode === "recommend" ? "/api/ai/recommend" : "/api/ai/recipe";
      const payload =
        mode === "recommend"
          ? { budget: budget ? Number(budget.replace(/\D/g, "")) : 0, preference }
          : { ingredients };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(45_000),
      });
      const raw = await res.text();
      let json: { ok?: boolean; text?: string; error?: string; usage?: AiUsage } | null = null;
      try {
        json = JSON.parse(raw) as { ok?: boolean; text?: string; error?: string; usage?: AiUsage };
      } catch {
        console.error("[TerasUsaha] Respons AI tidak valid:", res.status, raw.slice(0, 200));
      }
      if (!json) {
        setError(
          res.status === 504 || res.status === 502
            ? "Server TerasAI sedang sibuk atau waktu habis. Coba lagi sebentar."
            : `TerasAI gagal dihubungi (HTTP ${res.status}). Coba lagi atau hubungi admin bila berulang.`,
        );
      } else if (!json.ok) {
        setError(json.error ?? "TerasAI gagal menjawab.");
      } else {
        setAnswer(json.text ?? "");
        if (json.usage) setUsage(json.usage);
      }
    } catch (error) {
      console.error("[TerasUsaha] Gagal menghubungi TerasAI:", error);
      const timedOut = error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError");
      setError(
        timedOut
          ? "Waktu tunggu TerasAI habis. Coba lagi sebentar."
          : "Tidak dapat terhubung ke TerasAI. Periksa koneksi Anda atau coba lagi beberapa saat.",
      );
    } finally {
      setLoading(false);
    }
  }

  const configured = status?.configured ?? false;

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        aria-label="Buka TerasAI"
        className="fixed bottom-20 right-4 z-30 flex items-center gap-2 rounded-xl border border-primary-dark/20 bg-primary px-4 py-3 text-sm font-semibold text-white shadow-[var(--shadow-soft)] transition-colors hover:bg-primary-dark md:bottom-6 md:right-6"
      >
        <ChefHat className="size-4 text-amber-300" aria-hidden="true" />
        <span className="hidden sm:inline">TerasAI</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <ChefHat className="size-5 text-primary" aria-hidden="true" />
              TerasAI
            </DialogTitle>
            <DialogDescription>Rekomendasi menu sesuai budget atau ide resep dari bahan di dapurmu.</DialogDescription>
          </DialogHeader>

          <div className="overflow-y-auto px-6 py-5">
            {!user ? (
              <div className="rounded-2xl bg-primary-soft p-6 text-center">
                <p className="font-display font-bold text-ink">Masuk untuk memakai TerasAI</p>
                <p className="mt-1 text-sm text-muted">
                  TerasAI tersedia untuk pelanggan dan mitra yang sudah masuk. Kuota harian: Reguler 2x, Plus 10x, Go 20x.
                </p>
                <Button asChild className="mt-4">
                  <Link href="/login?next=/" onClick={() => setOpen(false)}>Masuk sekarang</Link>
                </Button>
              </div>
            ) : (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background px-3.5 py-2.5 text-xs">
                  <span className="text-muted">
                    Status:{" "}
                    {loadingStatus ? (
                      "memeriksa…"
                    ) : configured ? (
                      <span className="font-semibold text-primary">Aktif</span>
                    ) : (
                      <span className="font-semibold text-amber-700">Belum dikonfigurasi</span>
                    )}
                  </span>
                  {usage ? (
                    <span className="font-medium text-ink">
                      Kuota hari ini: {usage.used}/{usage.limit} · sisa {usage.remaining}
                    </span>
                  ) : null}
                </div>

                {status && !configured ? (
                  <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    TerasAI belum aktif di lingkungan ini. Hubungi admin untuk mengaktifkannya.
                  </div>
                ) : null}

                <Tabs value={mode} onValueChange={(v) => { setMode(v as "recommend" | "recipe"); setAnswer(""); setError(""); }}>
                  <TabsList className="w-full">
                    <TabsTrigger value="recommend" className="flex-1"><UtensilsCrossed className="size-4" /> Rekomendasi Menu</TabsTrigger>
                    <TabsTrigger value="recipe" className="flex-1"><ChefHat className="size-4" /> Ide Resep</TabsTrigger>
                  </TabsList>
                  <TabsContent value="recommend" className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Budget (opsional)" htmlFor="ai-budget">
                        <RupiahInput id="ai-budget" placeholder="Contoh: 50.000" value={budget} onValueChange={setBudget} maxDigits={9} />
                      </Field>
                      <Field label="Preferensi rasa / menu" htmlFor="ai-pref">
                        <Input id="ai-pref" placeholder="Pedas, gurih, kopi, sayur…" value={preference} onChange={(e) => setPreference(e.target.value)} maxLength={120} />
                      </Field>
                    </div>
                    <p className="text-xs text-muted">Rekomendasi diambil dari katalog produk yang sedang tersedia di TerasUsaha.</p>
                  </TabsContent>
                  <TabsContent value="recipe" className="space-y-3">
                    <Field label="Bahan yang ada di dapur" htmlFor="ai-ingredients" hint="Pisahkan dengan koma. Contoh: bayam, jagung, tempe, bawang merah.">
                      <Input id="ai-ingredients" placeholder="Tulis bahan-bahan di sini…" value={ingredients} onChange={(e) => setIngredients(e.target.value)} maxLength={300} />
                    </Field>
                  </TabsContent>
                </Tabs>

                <Button onClick={() => void submit()} disabled={loading || !configured} className="mt-4 w-full" size="lg">
                  {loading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  {loading ? "TerasAI sedang berpikir…" : "Minta Saran TerasAI"}
                </Button>

                {error ? (
                  <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
                ) : null}

                {answer ? (
                  <div className="mt-4 rounded-2xl border border-line bg-background p-4">
                    <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                      <ChefHat className="size-3.5" aria-hidden="true" /> Saran TerasAI
                    </p>
                    <AiAnswer text={answer} />
                    <p className="mt-4 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
                      Hasil AI dapat keliru. Cek kembali harga dan ketersediaan produk sebelum memesan.
                    </p>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
