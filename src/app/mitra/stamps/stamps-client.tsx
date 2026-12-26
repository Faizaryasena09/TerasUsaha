"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Minus, Plus, Save, Search, Stamp, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { MemberQrCard } from "@/components/shared/member-qr-card";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { addStampAction, updateStampProgramAction } from "@/actions/stamp.actions";
import { formatDateTime } from "@/lib/format";

type CardRow = {
  id: string;
  customerName: string;
  customerPhone: string;
  customerMemberCode: string | null;
  stamps: number;
  stampTarget: number;
  rewardsRedeemed: number;
  updatedAt: string;
};

type EntryRow = {
  id: string;
  delta: number;
  stampsAfter: number;
  source: string;
  note: string | null;
  actorName: string;
  createdAt: string;
  customerName: string;
  customerMemberCode: string | null;
};

export function MitraStampsClient({
  baseUrl,
  storeName,
  program,
  cards,
  entries,
}: {
  baseUrl: string;
  storeName: string;
  program: { name: string; stampTarget: number; rewardNote: string; isActive: boolean };
  cards: CardRow[];
  entries: EntryRow[];
}) {
  const router = useRouter();
  const [savingProgram, setSavingProgram] = useState(false);
  const [programForm, setProgramForm] = useState(program);
  const [identifier, setIdentifier] = useState("");
  const [adding, setAdding] = useState<"plus" | "minus" | null>(null);
  const [lookupResult, setLookupResult] = useState("");
  const [filter, setFilter] = useState("");

  const joinUrl = `${baseUrl}/member`;

  async function saveProgram(e: React.FormEvent) {
    e.preventDefault();
    setSavingProgram(true);
    try {
      const res = await updateStampProgramAction(programForm);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyimpan pengaturan stempel.");
        return;
      }
      toast.success(res.message ?? "Pengaturan stempel disimpan.");
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server.");
    } finally {
      setSavingProgram(false);
    }
  }

  async function submitStamp(delta: number) {
    const value = identifier.trim();
    if (!value) {
      toast.error("Masukkan nama, nomor HP, atau kode member.");
      return;
    }
    setAdding(delta > 0 ? "plus" : "minus");
    setLookupResult("");
    try {
      const res = await addStampAction({ identifier: value, delta, note: delta > 0 ? "Ditambah manual oleh kasir" : "Dikurangi manual oleh kasir" });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memperbarui stempel.");
        setLookupResult(res.error ?? "Gagal memperbarui stempel.");
        return;
      }
      const extra = res.data?.rewardEarned ? " Hadiah tercapai." : "";
      const text = `${res.message ?? "Stempel diperbarui."} (${res.data?.stamps ?? 0}/${res.data?.stampTarget ?? programForm.stampTarget})${extra}`;
      toast.success(text);
      setLookupResult(text);
      setIdentifier("");
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server.");
    } finally {
      setAdding(null);
    }
  }

  const filteredCards = cards.filter((c) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      c.customerName.toLowerCase().includes(q) ||
      c.customerPhone.toLowerCase().includes(q) ||
      (c.customerMemberCode ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <PageHeading
        title="Stempel Member"
        description="Kelola kartu stempel pelanggan. Tambah stempel lewat pindai QR member, nama, atau nomor HP."
        actions={<Badge variant="outline">{storeName}</Badge>}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <MemberQrCard
          value={joinUrl}
          title="QR Daftar / Masuk Member"
          description="Tampilkan QR ini ke pelanggan. Dari sini mereka bisa masuk atau daftar, lalu langsung ke halaman stempel member."
          label="Untuk pelanggan"
        />

        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <p className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Stamp className="size-4 text-primary" /> Pengaturan Program Stempel
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted">Atur target stempel dan hadiah untuk toko Anda.</p>
          <form onSubmit={saveProgram} className="mt-4 space-y-4">
            <Field label="Nama program" htmlFor="program-name">
              <Input id="program-name" value={programForm.name} onChange={(e) => setProgramForm((p) => ({ ...p, name: e.target.value }))} maxLength={80} required />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Target stempel" htmlFor="program-target" hint="Jumlah stempel untuk dapat 1 hadiah (2-50).">
                <Input id="program-target" type="number" min={2} max={50} value={programForm.stampTarget} onChange={(e) => setProgramForm((p) => ({ ...p, stampTarget: Number(e.target.value) }))} required />
              </Field>
              <label className="flex items-center gap-3 rounded-xl border border-line bg-background px-4 py-3 text-sm text-ink sm:mt-7">
                <input
                  type="checkbox"
                  checked={programForm.isActive}
                  onChange={(e) => setProgramForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="size-4 accent-[var(--primary)]"
                />
                Program aktif
              </label>
            </div>
            <Field label="Hadiah" htmlFor="program-reward" hint="Contoh: Gratis 1 es teh, diskon Rp10.000, atau hadiah pilihan.">
              <Textarea id="program-reward" value={programForm.rewardNote} onChange={(e) => setProgramForm((p) => ({ ...p, rewardNote: e.target.value }))} rows={3} maxLength={200} />
            </Field>
            <Button type="submit" disabled={savingProgram}>
              {savingProgram ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Simpan pengaturan
            </Button>
          </form>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
        <p className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <UserRound className="size-4 text-primary" /> Tambah Stempel Manual
        </p>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Masukkan kode member, nama, atau nomor HP pelanggan. Anda juga bisa memindai QR member pelanggan lalu tekan tombol tambah di halaman member.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <Input
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Contoh: TUABC123, 08123456789, atau @Nama"
              aria-label="Kode member, nama, atau nomor HP"
            />
          </div>
          <div className="flex gap-2">
            <Button type="button" onClick={() => submitStamp(1)} disabled={adding !== null}>
              {adding === "plus" ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Tambah stempel
            </Button>
            <Button type="button" variant="outline" onClick={() => submitStamp(-1)} disabled={adding !== null}>
              {adding === "minus" ? <Loader2 className="size-4 animate-spin" /> : <Minus className="size-4" />} Kurangi
            </Button>
          </div>
        </div>
        {lookupResult ? <p className="mt-3 rounded-xl bg-background px-3 py-2 text-sm text-ink">{lookupResult}</p> : null}
      </section>

      <div className="mt-6 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">Daftar Member Stempel</h2>
              <p className="mt-0.5 text-xs text-muted">Member yang sudah punya kartu stempel di toko Anda.</p>
            </div>
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Cari nama/HP/kode" className="pl-9" aria-label="Cari member" />
            </div>
          </div>
          {filteredCards.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line bg-background px-4 py-8 text-center text-sm text-muted">
              Belum ada member stempel yang cocok.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                    <th className="py-2 pr-3">Member</th>
                    <th className="py-2 pr-3">Kode</th>
                    <th className="py-2 pr-3">Stempel</th>
                    <th className="py-2 pr-3">Hadiah</th>
                    <th className="py-2">Pembaruan</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCards.map((c) => (
                    <tr key={c.id} className="border-b border-line/70 align-top">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-ink">{c.customerName}</p>
                        <p className="text-xs text-muted">{c.customerPhone || "-"}</p>
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs text-ink">{c.customerMemberCode || "-"}</td>
                      <td className="py-3 pr-3">
                        <span className="font-semibold text-ink">{c.stamps}</span>
                        <span className="text-muted">/{c.stampTarget}</span>
                      </td>
                      <td className="py-3 pr-3 text-ink">{c.rewardsRedeemed}</td>
                      <td className="py-3 text-xs text-muted">{c.updatedAt ? formatDateTime(c.updatedAt) : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <h2 className="font-display text-lg font-bold text-ink">Riwayat Stempel Terbaru</h2>
          <p className="mt-0.5 text-xs text-muted">Catatan penambahan/pengurangan stempel di toko Anda.</p>
          {entries.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line bg-background px-4 py-8 text-center text-sm text-muted">
              Belum ada riwayat stempel.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {entries.map((e) => (
                <li key={e.id} className="rounded-xl bg-background px-3.5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{e.customerName}</p>
                      <p className="text-[11px] text-muted">{e.customerMemberCode || "Tanpa kode"} · {e.actorName}</p>
                      {e.note ? <p className="mt-1 text-xs text-muted">{e.note}</p> : null}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={`text-sm font-bold ${e.delta >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{e.delta >= 0 ? "+" : ""}{e.delta}</p>
                      <p className="text-[11px] text-muted">Saldo {e.stampsAfter}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-muted">{formatDateTime(e.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
