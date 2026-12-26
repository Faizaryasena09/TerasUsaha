"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, QrCode, RotateCcw, Search, Stamp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { resetStampCardAction } from "@/actions/stamp.actions";
import { formatDateTime } from "@/lib/format";

type CardRow = {
  id: string;
  storeName: string;
  customerName: string;
  customerPhone: string;
  customerMemberCode: string | null;
  stamps: number;
  stampTarget: number;
  rewardsRedeemed: number;
  updatedAt: string;
  programName: string;
};

type MemberRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  memberCode: string | null;
  role: string;
  stampCardCount: number;
};

function qrSrc(value: string, size: number) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=10&data=${encodeURIComponent(value)}`;
}

export function AdminStampsClient({ cards, members }: { cards: CardRow[]; members: MemberRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [qrMember, setQrMember] = useState<MemberRow | null>(null);
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter((c) =>
      [c.customerName, c.customerPhone, c.customerMemberCode ?? "", c.storeName, c.programName].some((v) => v.toLowerCase().includes(q)),
    );
  }, [cards, query]);

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members.slice(0, 50);
    return members.filter((m) =>
      [m.name, m.email, m.phone, m.memberCode ?? "", m.role].some((v) => v.toLowerCase().includes(q)),
    ).slice(0, 50);
  }, [members, query]);

  async function resetCard(cardId: string) {
    if (!confirm("Reset progres stempel kartu ini menjadi 0? Tindakan ini akan dicatat.")) return;
    setBusyId(cardId);
    try {
      const res = await resetStampCardAction({ cardId });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mereset stempel.");
        return;
      }
      toast.success(res.message ?? "Stempel direset.");
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeading
        title="Stempel Member"
        description="Pantau member dan kartu stempel. Admin dapat mereset progres stempel dan membuka QR member."
        actions={<Badge variant="outline">{cards.length} kartu stempel</Badge>}
      />

      <div className="mb-4 max-w-md">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari member, toko, kode, atau HP" className="pl-9" aria-label="Cari member stempel" />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <h2 className="font-display text-lg font-bold text-ink">Member</h2>
          <p className="mt-0.5 text-xs text-muted">Buka QR member untuk dicetak/ditampilkan, atau gunakan kode member saat membantu kasir.</p>
          {filteredMembers.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line bg-background px-4 py-8 text-center text-sm text-muted">Tidak ada member yang cocok.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                    <th className="py-2 pr-3">Member</th>
                    <th className="py-2 pr-3">Kode</th>
                    <th className="py-2 pr-3">Kartu</th>
                    <th className="py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((m) => (
                    <tr key={m.id} className="border-b border-line/70 align-top">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-ink">{m.name}</p>
                        <p className="text-xs text-muted">{m.phone || m.email}</p>
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs text-ink">{m.memberCode || "-"}</td>
                      <td className="py-3 pr-3 text-ink">{m.stampCardCount}</td>
                      <td className="py-3">
                        <Button type="button" variant="outline" size="sm" disabled={!m.memberCode} onClick={() => setQrMember(m)}>
                          <QrCode className="size-3.5" /> QR
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <h2 className="font-display text-lg font-bold text-ink">Kartu Stempel</h2>
          <p className="mt-0.5 text-xs text-muted">Reset progres jika ada koreksi. Hapus akun member dilakukan dari menu Pengguna.</p>
          {filteredCards.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line bg-background px-4 py-8 text-center text-sm text-muted">Belum ada kartu stempel.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                    <th className="py-2 pr-3">Member</th>
                    <th className="py-2 pr-3">Toko</th>
                    <th className="py-2 pr-3">Progres</th>
                    <th className="py-2 pr-3">Pembaruan</th>
                    <th className="py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCards.map((c) => (
                    <tr key={c.id} className="border-b border-line/70 align-top">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-ink">{c.customerName}</p>
                        <p className="text-xs text-muted">{c.customerMemberCode || c.customerPhone || "-"}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="text-ink">{c.storeName}</p>
                        <p className="text-xs text-muted">{c.programName}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-ink">{c.stamps}/{c.stampTarget}</p>
                        <p className="text-xs text-muted">{c.rewardsRedeemed} hadiah</p>
                      </td>
                      <td className="py-3 pr-3 text-xs text-muted">{c.updatedAt ? formatDateTime(c.updatedAt) : "-"}</td>
                      <td className="py-3">
                        <Button type="button" variant="outline" size="sm" disabled={busyId === c.id} onClick={() => void resetCard(c.id)}>
                          {busyId === c.id ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />} Reset
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <Dialog open={Boolean(qrMember)} onOpenChange={(open) => { if (!open) setQrMember(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>QR Member</DialogTitle>
            <DialogDescription>
              {qrMember ? `${qrMember.name} · ${qrMember.memberCode ?? "Belum ada kode"}` : ""}
            </DialogDescription>
          </DialogHeader>
          {qrMember?.memberCode ? (
            <div className="flex flex-col items-center gap-4">
              <div className="rounded-2xl border border-line bg-white p-4">
                <img
                  src={qrSrc(`${origin}/m/${qrMember.memberCode}`, 720)}
                  alt={`QR member ${qrMember.name}`}
                  width={320}
                  height={320}
                  className="size-[280px] rounded-lg object-contain sm:size-[320px]"
                />
              </div>
              <p className="break-all text-center text-xs text-muted">{origin}/m/{qrMember.memberCode}</p>
              <Badge variant="outline"><Stamp className="size-3" /> {qrMember.memberCode}</Badge>
            </div>
          ) : (
            <p className="text-sm text-muted">Member ini belum memiliki kode member.</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
