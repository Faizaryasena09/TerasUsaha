"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, MessageSquareWarning, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { createReportAction, replyReportAction, updateReportStatusAction } from "@/actions/report.actions";
import { REPORT_CATEGORIES, REPORT_STATUSES, type ReportView, type ReportStatus } from "@/services/report.service";
import { formatDateTime } from "@/lib/format";

function statusVariant(status: string): "default" | "outline" | "danger" | "muted" {
  if (status === "resolved") return "default";
  if (status === "in_review") return "outline";
  if (status === "rejected") return "danger";
  return "muted";
}

function statusLabel(status: string) {
  return REPORT_STATUSES.find((s) => s.value === status)?.label ?? status;
}

export function ReportCenter({ reports, mode }: { reports: ReportView[]; mode: "user" | "admin" }) {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("penipuan");
  const [description, setDescription] = useState("");
  const [orderId, setOrderId] = useState("");
  const [saving, setSaving] = useState(false);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [nextStatus, setNextStatus] = useState<Record<string, ReportStatus>>({});

  async function submit() {
    setSaving(true);
    try {
      const res = await createReportAction({ subject, category, description, orderId });
      if (!res.ok) { toast.error(res.error ?? "Gagal mengirim laporan."); return; }
      toast.success(res.message ?? "Laporan terkirim.");
      setSubject(""); setCategory("penipuan"); setDescription(""); setOrderId("");
      router.refresh();
    } catch { toast.error("Tidak dapat terhubung ke server."); } finally { setSaving(false); }
  }

  async function reply(reportId: string) {
    const message = (replyText[reportId] ?? "").trim();
    if (!message) return;
    setReplyingId(reportId);
    try {
      const res = await replyReportAction({ reportId, message, nextStatus: mode === "admin" ? nextStatus[reportId] : undefined });
      if (!res.ok) { toast.error(res.error ?? "Gagal mengirim balasan."); return; }
      toast.success(res.message ?? "Balasan terkirim.");
      setReplyText((p) => ({ ...p, [reportId]: "" }));
      router.refresh();
    } catch { toast.error("Tidak dapat terhubung ke server."); } finally { setReplyingId(null); }
  }

  async function setStatus(reportId: string, status: ReportStatus) {
    const res = await updateReportStatusAction({ reportId, status });
    if (!res.ok) { toast.error(res.error ?? "Gagal memperbarui status."); return; }
    toast.success(res.message ?? "Status diperbarui.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {mode === "user" && (
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink"><MessageSquareWarning className="size-5 text-primary" /> Buat Laporan</h2>
          <p className="mt-1 text-sm text-muted">Laporkan masalah seperti penipuan, pembayaran, pesanan, atau kendala akun. Admin akan meninjau dan membalas laporan Anda.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Subjek laporan" htmlFor="report-subject">
                <Input id="report-subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} placeholder="Contoh: Penjual tidak mengirim pesanan" />
              </Field>
            </div>
            <div>
              <label htmlFor="report-category" className="mb-1.5 block text-sm font-medium text-ink">Kategori</label>
              <select id="report-category" value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 w-full rounded-xl border border-line bg-background px-3 text-sm text-ink">
                {REPORT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <Field label="ID Pesanan (opsional)" htmlFor="report-order">
                <Input id="report-order" value={orderId} onChange={(e) => setOrderId(e.target.value)} maxLength={80} placeholder="Contoh: ord_..." />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Penjelasan masalah" htmlFor="report-desc" hint="Jelaskan kronologi singkat agar admin bisa menindaklanjuti.">
                <Textarea id="report-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={4} placeholder="Tulis penjelasan masalah Anda..." />
              </Field>
            </div>
          </div>
          <div className="mt-4">
            <Button onClick={() => void submit()} disabled={saving}>{saving ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} {saving ? "Mengirim..." : "Kirim Laporan"}</Button>
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-ink">{mode === "admin" ? "Daftar Laporan" : "Riwayat Laporan Anda"}</h2>
          <span className="text-sm text-muted">{reports.length} laporan</span>
        </div>
        {reports.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-sm text-muted">Belum ada laporan.</div>
        ) : reports.map((r) => (
          <article key={r.id} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display font-bold text-ink">{r.subject}</h3>
                  <Badge variant={statusVariant(r.status)}>{statusLabel(r.status)}</Badge>
                  <Badge variant="muted">{REPORT_CATEGORIES.find((c) => c.value === r.category)?.label ?? r.category}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted">{r.userName} ({r.userRole}) · {formatDateTime(r.createdAt)}{r.orderId ? ` · Pesanan: ${r.orderId}` : ""}</p>
              </div>
              {mode === "admin" && (
                <select value={nextStatus[r.id] ?? r.status} onChange={(e) => { const v = e.target.value as ReportStatus; setNextStatus((p) => ({ ...p, [r.id]: v })); void setStatus(r.id, v); }} className="h-9 rounded-lg border border-line bg-background px-2 text-xs text-ink">
                  {REPORT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              )}
            </div>

            <div className="mt-4 space-y-3">
              {r.messages.map((m) => {
                const isAdmin = m.senderRole === "admin";
                return (
                  <div key={m.id} className={`rounded-xl px-4 py-3 text-sm ${isAdmin ? "bg-primary-soft border border-primary/10" : "bg-background border border-line"}`}>
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span className="font-semibold text-ink">{m.senderName}</span>
                      <span>{isAdmin ? "Admin" : "Pengguna"}</span>
                      <span>{formatDateTime(m.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed text-ink/90">{m.message}</p>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Textarea value={replyText[r.id] ?? ""} onChange={(e) => setReplyText((p) => ({ ...p, [r.id]: e.target.value }))} maxLength={2000} rows={2} placeholder={mode === "admin" ? "Tulis balasan untuk pengguna..." : "Tulis balasan tambahan..."} className="min-h-[52px]" />
              <Button onClick={() => void reply(r.id)} disabled={replyingId === r.id || !(replyText[r.id] ?? "").trim()} className="sm:self-end">
                {replyingId === r.id ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Balas
              </Button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
