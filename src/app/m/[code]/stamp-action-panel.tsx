"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Minus, Plus, Stamp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addStampAction } from "@/actions/stamp.actions";

export function StampActionPanel({
  memberCode,
  memberName,
  memberPhone,
  viewerRole,
}: {
  memberCode: string;
  memberName: string;
  memberPhone: string;
  viewerRole: "admin" | "mitra" | "customer";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<"plus" | "minus" | null>(null);
  const [message, setMessage] = useState("");

  async function apply(delta: number) {
    if (viewerRole !== "mitra") {
      toast.error("Penambahan stempel dari halaman ini tersedia untuk akun kasir/mitra.");
      return;
    }
    setLoading(delta > 0 ? "plus" : "minus");
    setMessage("");
    try {
      const res = await addStampAction({ identifier: memberCode, delta, note: delta > 0 ? "Ditambah dari scan QR member" : "Dikurangi dari panel kasir" });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memperbarui stempel.");
        setMessage(res.error ?? "Gagal memperbarui stempel.");
        return;
      }
      const extra = res.data?.rewardEarned ? " Hadiah tercapai, stempel dihitung ulang untuk periode berikutnya." : "";
      const text = `${res.message ?? "Stempel diperbarui."}${extra}`;
      toast.success(text);
      setMessage(text);
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
      <p className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Stamp className="size-4 text-primary" /> Panel Kasir
      </p>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        {viewerRole === "mitra"
          ? `Tambahkan stempel untuk ${memberName} (${memberPhone || memberCode}) ke program stempel toko Anda.`
          : "Akun admin dapat mengelola progres member dari panel admin. Untuk menambah stempel operasional, gunakan akun kasir/mitra toko."}
      </p>

      {viewerRole === "mitra" ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" onClick={() => apply(1)} disabled={loading !== null}>
            {loading === "plus" ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Tambah 1 stempel
          </Button>
          <Button type="button" variant="outline" onClick={() => apply(-1)} disabled={loading !== null}>
            {loading === "minus" ? <Loader2 className="size-4 animate-spin" /> : <Minus className="size-4" />} Kurangi 1
          </Button>
        </div>
      ) : null}

      {message ? <p className="mt-3 rounded-xl bg-background px-3 py-2 text-sm text-ink">{message}</p> : null}
    </section>
  );
}
