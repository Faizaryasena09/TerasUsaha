import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { ArrowRight, LogIn, ShieldCheck, Stamp, Store, TicketCheck, UserPlus, KeyRound } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { getMemberPublicProfile } from "@/services/stamp.service";
import { MemberQrCard } from "@/components/shared/member-qr-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { StampActionPanel } from "./stamp-action-panel";

export const metadata: Metadata = { title: "Kartu Member TerasUsaha" };

export default async function MemberCardPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const profile = getMemberPublicProfile(code);
  if (!profile) notFound();

  const viewer = await getCurrentUser();
  const member = profile.user;
  const cards = profile.cards;
  const isOwner = viewer?.id === member.id;
  const isMitra = viewer?.role === "mitra";
  const isAdmin = viewer?.role === "admin";

  // Owner yang sudah login: arahkan ke halaman stempel utama mereka.
  if (isOwner) {
    redirect("/customer/stamps");
  }

  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "http";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const base = `${proto}://${host}`;
  const memberUrl = `${base}/m/${member.memberCode ?? code}`;
  const next = encodeURIComponent(`/m/${member.memberCode ?? code}`);

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
            <Store className="size-4" /> TerasUsaha
          </Link>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Kartu Member</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Halaman ini dipakai untuk cek stempel member dan membantu kasir menambah stempel dengan aman.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-sm font-medium text-muted">
                  <Stamp className="size-4 text-primary" /> Profil Member
                </p>
                <p className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">{member.name}</p>
                <p className="mt-1 text-sm text-muted">
                  {member.phone ? `HP: ${member.phone}` : "Nomor HP belum tercatat"}
                </p>
              </div>
              <div className="rounded-2xl bg-primary-soft px-4 py-3 text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-dark">Kode member</p>
                <p className="mt-1 font-display text-2xl font-extrabold tracking-wide text-primary-dark">{member.memberCode}</p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-background px-4 py-3">
                <p className="text-[11px] text-muted">Kartu stempel</p>
                <p className="mt-1 font-display text-xl font-extrabold text-ink">{cards.length}</p>
              </div>
              <div className="rounded-2xl bg-background px-4 py-3">
                <p className="text-[11px] text-muted">Total stempel</p>
                <p className="mt-1 font-display text-xl font-extrabold text-ink">{cards.reduce((s, c) => s + c.stamps, 0)}</p>
              </div>
              <div className="rounded-2xl bg-background px-4 py-3">
                <p className="text-[11px] text-muted">Hadiah didapat</p>
                <p className="mt-1 font-display text-xl font-extrabold text-ink">{cards.reduce((s, c) => s + c.rewardsRedeemed, 0)}</p>
              </div>
            </div>

            {!viewer ? (
              <div className="mt-5 rounded-2xl border border-line bg-background p-4">
                <p className="font-display text-base font-bold text-ink">Masuk untuk cek stempel Anda</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  Jika ini kartu Anda, masuk atau daftar agar stempel tersimpan ke akun Anda. Setelah masuk, pindai QR ini lagi untuk langsung membuka halaman stempel Anda.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild>
                    <Link href={`/login?next=${next}`}><LogIn className="size-4" /> Masuk</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={`/register?next=${next}`}><UserPlus className="size-4" /> Daftar akun baru</Link>
                  </Button>
                </div>
              </div>
            ) : isOwner ? null : (
              <div className="mt-5 rounded-2xl border border-line bg-background p-4">
                <p className="font-display text-base font-bold text-ink">Anda masuk sebagai {viewer.name}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  {isMitra
                    ? "Anda dapat menambah stempel untuk member ini dari panel kasir di bawah."
                    : isAdmin
                    ? "Anda dapat mengelola member ini dari panel admin."
                    : "Ini adalah kartu member orang lain. Untuk melihat stempel Anda sendiri, buka halaman stempel Anda."}
                </p>
                {!isMitra && !isAdmin ? (
                  <Button asChild variant="outline" className="mt-3">
                    <Link href="/customer/stamps">Buka stempel saya <ArrowRight className="size-4" /></Link>
                  </Button>
                ) : null}
              </div>
            )}

            <div className="mt-5 rounded-2xl border border-dashed border-line px-4 py-3 text-sm leading-relaxed text-muted">
              <p className="flex items-center gap-2 font-semibold text-ink"><KeyRound className="size-4 text-primary" /> Lupa kata sandi?</p>
              <p className="mt-1">
                Minta bantuan kasir atau admin TerasUsaha untuk reset kata sandi. Siapkan kode member <span className="font-semibold text-ink">{member.memberCode}</span> atau nomor HP terdaftar agar petugas bisa menemukan akun Anda.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href={`/forgot-password${member.email ? `?email=${encodeURIComponent(member.email)}` : ""}`}>Minta reset kata sandi</Link>
                </Button>
              </div>
            </div>
          </section>

          <MemberQrCard
            value={memberUrl}
            title="QR Kartu Member"
            description="QR ini mengarah ke halaman member. Bisa dipakai untuk cek stempel atau dipindai kasir."
            label="QR member"
          />
        </div>

        {(isMitra || isAdmin) ? (
          <div className="mt-6">
            <StampActionPanel
              memberCode={member.memberCode ?? code}
              memberName={member.name}
              memberPhone={member.phone}
              viewerRole={viewer!.role}
            />
          </div>
        ) : null}

        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">Kartu Stempel</h2>
              <p className="mt-0.5 text-xs text-muted">Progres stempel member di tiap toko.</p>
            </div>
            <Badge variant="outline">{cards.length} kartu</Badge>
          </div>

          {cards.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center shadow-[var(--shadow-soft)]">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
                <Stamp className="size-6" />
              </span>
              <h3 className="mt-3 font-display text-lg font-bold text-ink">Belum ada stempel</h3>
              <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted">
                Belum ada kartu stempel untuk member ini. Stempel akan muncul setelah transaksi pertama atau saat kasir menambahkan stempel.
              </p>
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
                            <div key={i} className={`grid aspect-square place-items-center rounded-xl border text-xs font-bold ${filled ? "border-primary bg-primary text-white" : "border-line bg-background text-muted/50"}`}>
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

        {!viewer ? (
          <section className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <p className="flex items-center gap-2 font-display text-base font-bold text-ink"><ShieldCheck className="size-4 text-primary" /> Bantuan kasir</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Jika Anda belum punya akun, minta kasir menunjukkan QR pendaftaran toko atau daftar dari tombol di atas. Jika sudah punya akun tapi lupa kata sandi, kasir/admin bisa membantu proses reset dari panel admin.
            </p>
          </section>
        ) : null}
      </div>
    </main>
  );
}
