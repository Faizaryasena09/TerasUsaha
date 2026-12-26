import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { QrCode, Stamp, Store, TicketCheck, UserPlus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findUserById } from "@/services/auth.service";
import { ensureInviteCode, ensureMemberCode, listStampProgramsForCustomer } from "@/services/stamp.service";
import { MemberQrCard } from "@/components/shared/member-qr-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Stempel Member" };

export default async function CustomerStampsPage() {
  const sessionUser = await requireUser("/customer/stamps");
  const user = findUserById(sessionUser.id);
  if (!user) return null;

  const memberCode = ensureMemberCode(user.id);
  const inviteCode = ensureInviteCode(user.id);
  const cards = listStampProgramsForCustomer(user.id);

  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "http";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const base = `${proto}://${host}`;
  const memberUrl = `${base}/m/${memberCode}`;
  const inviteUrl = `${base}/register?ref=${encodeURIComponent(inviteCode)}`;

  return (
    <div>
      <div className="mb-5">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Stempel Member</h1>
        <p className="mt-1 text-sm text-muted">
          Tunjukkan QR member Anda ke kasir untuk menambah stempel, cek progres hadiah, dan ajak teman bergabung.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-muted">
                <Stamp className="size-4 text-primary" /> Kartu Member Anda
              </p>
              <p className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">{user.name}</p>
              <p className="mt-1 text-sm text-muted">{user.phone || "Nomor HP belum diisi"}{user.email ? ` · ${user.email}` : ""}</p>
            </div>
            <div className="rounded-2xl bg-primary-soft px-4 py-3 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-dark">Kode member</p>
              <p className="mt-1 font-display text-2xl font-extrabold tracking-wide text-primary-dark">{memberCode}</p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-background px-4 py-3">
              <p className="text-[11px] text-muted">Kartu stempel aktif</p>
              <p className="mt-1 font-display text-xl font-extrabold text-ink">{cards.length}</p>
            </div>
            <div className="rounded-2xl bg-background px-4 py-3">
              <p className="text-[11px] text-muted">Total stempel</p>
              <p className="mt-1 font-display text-xl font-extrabold text-ink">{cards.reduce((s, c) => s + c.stamps, 0)}</p>
            </div>
            <div className="rounded-2xl bg-background px-4 py-3">
              <p className="text-[11px] text-muted">Hadiah pernah didapat</p>
              <p className="mt-1 font-display text-xl font-extrabold text-ink">{cards.reduce((s, c) => s + c.rewardsRedeemed, 0)}</p>
            </div>
          </div>
          <div className="mt-5 rounded-2xl border border-dashed border-line bg-background px-4 py-3 text-sm leading-relaxed text-muted">
            Saat di kasir, sebutkan nama atau nomor HP Anda, atau tunjukkan QR member ini. Kasir juga bisa memindai QR Anda untuk menambah stempel.
          </div>
        </section>

        <MemberQrCard
          value={memberUrl}
          title="QR Member Anda"
          description="Pindai QR ini untuk membuka halaman stempel Anda. Kasir dapat memindainya untuk menambah stempel."
          label="Untuk kasir dan cek stempel"
        />
      </div>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Kartu Stempel Saya</h2>
            <p className="mt-0.5 text-xs text-muted">Setiap toko punya kartu stempel sendiri. Stempel bertambah setelah transaksi selesai atau saat kasir menambahkannya.</p>
          </div>
          <Badge variant="outline">{cards.length} kartu</Badge>
        </div>

        {cards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center shadow-[var(--shadow-soft)]">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
              <Stamp className="size-6" />
            </span>
            <h3 className="mt-3 font-display text-lg font-bold text-ink">Belum ada kartu stempel</h3>
            <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted">
              Kartu stempel akan muncul setelah Anda berbelanja di toko mitra atau saat kasir menambahkan stempel pertama Anda.
            </p>
            <Button asChild className="mt-4">
              <Link href="/explore"><Store className="size-4" /> Jelajahi Toko</Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {cards.map((card) => {
              const pct = Math.min(100, Math.round((card.stamps / Math.max(1, card.stampTarget)) * 100));
              return (
                <article key={card.id} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Toko</p>
                      <h3 className="mt-0.5 truncate font-display text-lg font-bold text-ink">{card.storeName}</h3>
                      <p className="mt-0.5 text-xs text-muted">{card.programName}</p>
                    </div>
                    {card.rewardsRedeemed > 0 ? (
                      <Badge variant="accent"><TicketCheck className="size-3" /> {card.rewardsRedeemed} hadiah</Badge>
                    ) : (
                      <Badge variant="muted">Aktif</Badge>
                    )}
                  </div>

                  <div className="mt-4">
                    <div className="flex items-end justify-between gap-2">
                      <p className="font-display text-3xl font-extrabold text-ink">{card.stamps}<span className="text-base font-semibold text-muted">/{card.stampTarget}</span></p>
                      <p className="text-xs text-muted">{pct}% menuju hadiah</p>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-primary-soft">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10">
                      {Array.from({ length: card.stampTarget }).map((_, i) => {
                        const filled = i < card.stamps;
                        return (
                          <div
                            key={i}
                            className={`grid aspect-square place-items-center rounded-xl border text-xs font-bold ${filled ? "border-primary bg-primary text-white" : "border-line bg-background text-muted/50"}`}
                            aria-label={filled ? `Stempel ${i + 1} terisi` : `Stempel ${i + 1} kosong`}
                          >
                            {filled ? "✓" : i + 1}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl bg-background px-3.5 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Hadiah</p>
                    <p className="mt-1 text-sm text-ink">{card.rewardNote || "Hadiah dari toko."}</p>
                  </div>
                  <p className="mt-3 text-[11px] text-muted">Pembaruan terakhir: {card.updatedAt ? formatDateTime(card.updatedAt) : "-"}</p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <MemberQrCard
          value={inviteUrl}
          title="Ajak Teman Bergabung"
          description="Bagikan QR atau tautan ini. Teman Anda bisa langsung daftar dan mulai mengumpulkan stempel."
          label="Kode undangan"
        />
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <p className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <UserPlus className="size-4 text-primary" /> Kode Undangan Anda
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Teman bisa memasukkan kode ini saat mendaftar, atau cukup pindai QR undangan.
          </p>
          <div className="mt-4 rounded-2xl bg-primary-soft px-4 py-5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-dark">Kode undangan</p>
            <p className="mt-2 font-display text-3xl font-extrabold tracking-[0.2em] text-primary-dark">{inviteCode}</p>
          </div>
          <div className="mt-4 space-y-2 text-sm text-muted">
            <p className="rounded-xl bg-background px-3 py-2">1. Bagikan QR undangan atau kode di atas.</p>
            <p className="rounded-xl bg-background px-3 py-2">2. Teman membuka tautan lalu daftar atau masuk.</p>
            <p className="rounded-xl bg-background px-3 py-2">3. Setelah punya akun, teman bisa langsung pakai QR member untuk kumpulkan stempel.</p>
          </div>
          <div className="mt-4 rounded-xl border border-dashed border-line px-3 py-3 text-xs leading-relaxed text-muted">
            <QrCode className="mr-1 inline size-3.5 text-primary" />
            Butuh bantuan? Tunjukkan QR member Anda ke kasir. Jika lupa kata sandi, kasir atau admin dapat membantu reset dari panel mereka.
          </div>
        </div>
      </section>
    </div>
  );
}
