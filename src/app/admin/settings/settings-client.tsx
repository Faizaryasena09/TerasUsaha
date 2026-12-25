"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Clock,
  Database,
  HardDrive,
  History,
  Info,
  Loader2,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Webhook,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { runMaintenanceAction } from "@/actions/admin.actions";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type Integration = { active: boolean; label: string; note: string };

type SettingsStatus = {
  appName: string;
  nodeVersion: string;
  maintenance: { lastRunAt: string | null };
  counts: Record<string, number>;
  integrations: {
    database: Integration;
    storage: Integration;
    googleOAuth: Integration;
    gemini: Integration;
    email: Integration;
    nominatim: Integration;
  };
};

type AuditRow = {
  id: string;
  actorName: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  detail: string | null;
  createdAt: string;
};

const INTEGRATION_ICON: Record<string, typeof Database> = {
  database: Database,
  storage: HardDrive,
  googleOAuth: ShieldCheck,
  gemini: Bot,
  email: Mail,
  nominatim: MapPin,
};

const COUNT_LABEL: Record<string, string> = {
  users: "Pengguna",
  products: "Produk",
  orders: "Pesanan",
  topups: "Top up",
  memberships: "Langganan",
  banners: "Banner",
  audit_logs: "Audit log",
};

export function SettingsAdminClient({ status, logs }: { status: SettingsStatus; logs: AuditRow[] }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [query, setQuery] = useState("");

  const integrationEntries = Object.entries(status.integrations) as [keyof SettingsStatus["integrations"], Integration][];
  const activeIntegrations = integrationEntries.filter(([, i]) => i.active).length;

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) =>
      `${l.actorName} ${l.action} ${l.targetType ?? ""} ${l.targetId ?? ""} ${l.detail ?? ""}`.toLowerCase().includes(q),
    );
  }, [logs, query]);

  async function runNow() {
    setRunning(true);
    try {
      const res = await runMaintenanceAction();
      if (!res.ok) {
        toast.error(res.error ?? "Maintenance gagal dijalankan.");
        return;
      }
      toast.success(res.message ?? "Maintenance selesai dijalankan.");
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div>
      <PageHeading
        title="Pengaturan & Integrasi"
        description="Status sistem, konfigurasi integrasi eksternal (ditampilkan apa adanya), pemeliharaan terjadwal, dan jejak audit."
        actions={
          <Button variant="outline" size="sm" onClick={() => router.refresh()}>
            <RefreshCw className="size-3.5" /> Muat Ulang
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="space-y-5">
          {/* Status integrasi */}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                  <Webhook className="size-5 text-primary" /> Status Integrasi Eksternal
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Integrasi yang belum dikonfigurasi tidak dianggap aktif. Fitur tetap berjalan dalam mode lokal.
                </p>
              </div>
              <Badge variant="outline">
                {activeIntegrations} dari {integrationEntries.length} aktif
              </Badge>
            </div>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {integrationEntries.map(([key, item]) => {
                const Icon = INTEGRATION_ICON[key] ?? Webhook;
                return (
                  <li key={key} className={cn("rounded-2xl border p-4", item.active ? "border-emerald-200 bg-emerald-50/60" : "border-line bg-background")}>
                    <div className="flex items-start justify-between gap-2">
                      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", item.active ? "bg-primary-light text-primary-dark" : "bg-slate-100 text-slate-500")}>
                        <Icon className="size-5" />
                      </span>
                      {item.active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          <CheckCircle2 className="size-3" /> Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          <XCircle className="size-3" /> Tidak Aktif
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-sm font-semibold text-ink">{item.label}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">{item.note}</p>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-primary-soft px-3.5 py-2.5 text-[11px] leading-relaxed text-primary-dark">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Nilai integrasi dibaca dari environment server saat permintaan masuk. Setelah mengubah <code className="rounded bg-white/60 px-1">.env.local</code>, mulai ulang server agar perubahan berlaku. Kunci rahasia tidak pernah dikirim ke browser.
              </span>
            </p>
          </section>

          {/* Audit log */}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <History className="size-5 text-primary" /> Audit Log
              </h2>
              <Badge variant="outline">{filteredLogs.length} dari {logs.length} catatan terbaru</Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted">Jejak aktivitas admin, verifikasi top up, perubahan status pesanan, dan transisi lain yang bersifat penting.</p>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari aktor, aksi, target, atau detail…" className="pl-9" aria-label="Cari audit log" />
            </div>
            {filteredLogs.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-line bg-background px-4 py-8 text-center text-sm text-muted">
                {logs.length === 0 ? "Belum ada aktivitas tercatat." : "Tidak ada catatan yang cocok dengan pencarian."}
              </p>
            ) : (
              <div className="mt-3 max-h-[560px] overflow-auto rounded-xl border border-line">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-background text-[11px] uppercase tracking-wide text-muted">
                    <tr className="border-b border-line">
                      <th className="px-3.5 py-2.5 font-semibold">Waktu</th>
                      <th className="px-3.5 py-2.5 font-semibold">Aktor</th>
                      <th className="px-3.5 py-2.5 font-semibold">Aksi</th>
                      <th className="px-3.5 py-2.5 font-semibold">Target</th>
                      <th className="px-3.5 py-2.5 font-semibold">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredLogs.map((log) => (
                      <tr key={log.id} className="align-top">
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-muted">{formatDateTime(log.createdAt)}</td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-ink">{log.actorName}</td>
                        <td className="whitespace-nowrap px-3.5 py-2.5">
                          <code className="rounded bg-background px-1.5 py-0.5 text-[11px] text-primary-dark">{log.action}</code>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-muted">
                          {log.targetType ? `${log.targetType}${log.targetId ? `:${log.targetId}` : ""}` : "-"}
                        </td>
                        <td className="px-3.5 py-2.5 leading-relaxed text-muted">{log.detail || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          {/* Info sistem */}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
              <Database className="size-5 text-primary" /> Informasi Sistem
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Aplikasi</dt>
                <dd className="font-semibold text-ink">{status.appName}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Runtime Node.js</dt>
                <dd className="font-semibold text-ink">{status.nodeVersion}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Database</dt>
                <dd className="font-semibold text-ink">SQLite (node:sqlite)</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Maintenance terakhir</dt>
                <dd className="text-right font-semibold text-ink">
                  {status.maintenance.lastRunAt ? formatDateTime(status.maintenance.lastRunAt) : "Belum pernah"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Jumlah data */}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <h2 className="font-display text-lg font-bold text-ink">Jumlah Data</h2>
            <ul className="mt-3 grid grid-cols-2 gap-2.5">
              {Object.entries(status.counts).map(([key, value]) => (
                <li key={key} className="rounded-xl bg-background px-3 py-2.5">
                  <p className="text-[11px] text-muted">{COUNT_LABEL[key] ?? key}</p>
                  <p className="mt-0.5 font-display text-lg font-extrabold text-ink">{value.toLocaleString("id-ID")}</p>
                </li>
              ))}
            </ul>
          </section>

          {/* Maintenance manual */}
          <section className="rounded-2xl border border-line bg-primary-soft p-5">
            <h2 className="flex items-center gap-2 font-display font-bold text-primary-dark">
              <Clock className="size-4" /> Pemeliharaan Sistem
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-primary-dark/90">
              Maintenance otomatis berjalan berkala dan mengubah: pesanan transfer belum dibayar yang lewat batas menjadi <strong>Dibatalkan</strong> (stok &amp; poin dikembalikan), top up lewat batas menjadi <strong>Kedaluwarsa</strong>, langganan berakhir kembali ke Reguler beserta pencabutan promosi, serta sesi kedaluwarsa dibersihkan.
            </p>
            <Button className="mt-3 w-full" onClick={() => void runNow()} disabled={running}>
              {running ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              {running ? "Menjalankan…" : "Jalankan Maintenance Sekarang"}
            </Button>
            <p className="mt-2.5 text-[11px] leading-relaxed text-primary-dark/80">
              Endpoint cron: <code className="rounded bg-white/60 px-1">POST /api/cron/maintenance</code> dengan header <code className="rounded bg-white/60 px-1">x-cron-secret</code> (atau <code className="rounded bg-white/60 px-1">Authorization: Bearer …</code>) sesuai nilai <code className="rounded bg-white/60 px-1">CRON_SECRET</code>. Bila <code className="rounded bg-white/60 px-1">CRON_SECRET</code> kosong, endpoint menolak semua permintaan.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
