"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  Ban,
  Coins,
  KeyRound,
  Loader2,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/charts";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import {
  adjustBalanceAction,
  adjustPointsAction,
  adminSetPasswordAction,
  deleteUserAction,
  resolvePasswordResetAction,
  setUserStatusAction,
} from "@/actions/admin.actions";
import { ROLE_LABEL, type UserRole } from "@/constants/status";
import { formatDate, formatNumber, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

export type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: string;
  balance: number;
  points: number;
  storeName: string | null;
  createdAt: string;
  plan: string;
};

type ResetRequestRow = { id: string; userId: string; email: string; userName: string; createdAt: string };

type DialogAction =
  | { type: "balance"; user: AdminUserRow }
  | { type: "points"; user: AdminUserRow }
  | { type: "password"; user: AdminUserRow }
  | { type: "status"; user: AdminUserRow }
  | { type: "delete"; user: AdminUserRow };

const ROLE_BADGE: Record<string, "default" | "accent" | "dark"> = { customer: "default", mitra: "accent", admin: "dark" };
const PLAN_LABEL: Record<string, string> = { reguler: "Reguler", plus: "Plus", go: "Go" };

export function UsersManager({
  users,
  resetRequests,
  currentUserId,
  initialQuery,
  initialRole,
}: {
  users: AdminUserRow[];
  resetRequests: ResetRequestRow[];
  currentUserId: string;
  initialQuery: string;
  initialRole: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [role, setRole] = useState(initialRole);

  const [action, setAction] = useState<DialogAction | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [resetTarget, setResetTarget] = useState<ResetRequestRow | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetting, setResetting] = useState(false);

  function applyFilter(e?: React.FormEvent) {
    e?.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (role) params.set("role", role);
    const qs = params.toString();
    router.push(qs ? `/admin/users?${qs}` : "/admin/users");
  }

  function openAction(next: DialogAction) {
    setAction(next);
    setAmount("");
    setNote("");
    setNewPassword("");
    setError("");
  }

  async function submitAction() {
    if (!action) return;
    setError("");
    setBusy(true);
    try {
      let res;
      if (action.type === "balance") {
        const value = Number(amount);
        if (!Number.isFinite(value) || value === 0 || !Number.isInteger(value)) {
          setError("Nominal harus bilangan bulat dan tidak nol. Gunakan tanda minus untuk mengurangi.");
          return;
        }
        if (note.trim().length < 3) {
          setError("Tuliskan alasan penyesuaian minimal 3 karakter.");
          return;
        }
        res = await adjustBalanceAction({ userId: action.user.id, amount: value, note: note.trim() });
      } else if (action.type === "points") {
        const value = Number(amount);
        if (!Number.isFinite(value) || value === 0 || !Number.isInteger(value)) {
          setError("Jumlah poin harus bilangan bulat dan tidak nol. Gunakan tanda minus untuk mengurangi.");
          return;
        }
        if (note.trim().length < 3) {
          setError("Tuliskan alasan penyesuaian minimal 3 karakter.");
          return;
        }
        res = await adjustPointsAction({ userId: action.user.id, amount: value, note: note.trim() });
      } else if (action.type === "password") {
        if (newPassword.length < 8) {
          setError("Password baru minimal 8 karakter.");
          return;
        }
        res = await adminSetPasswordAction({ userId: action.user.id, newPassword });
      } else if (action.type === "status") {
        const nextStatus = action.user.status === "suspended" ? "active" : "suspended";
        res = await setUserStatusAction({ userId: action.user.id, status: nextStatus });
      } else {
        res = await deleteUserAction({ userId: action.user.id });
      }
      if (!res.ok) {
        setError(res.error ?? "Tindakan gagal diproses.");
        return;
      }
      toast.success(res.message ?? "Tindakan berhasil.");
      setAction(null);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function submitResetRequest() {
    if (!resetTarget) return;
    setResetError("");
    if (resetPassword.length < 8) {
      setResetError("Password baru minimal 8 karakter.");
      return;
    }
    setResetting(true);
    try {
      const res = await resolvePasswordResetAction({ requestId: resetTarget.id, newPassword: resetPassword });
      if (!res.ok) {
        setResetError(res.error ?? "Gagal menyelesaikan reset password.");
        return;
      }
      toast.success(res.message ?? "Permintaan reset password diselesaikan.");
      setResetTarget(null);
      setResetPassword("");
      router.refresh();
    } catch {
      setResetError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div>
      <PageHeading
        title="Kelola Pengguna"
        description="Cari pengguna, sesuaikan saldo & poin, tangguhkan akun, reset password, atau hapus akun dengan aman (soft delete + anonimisasi)."
        actions={<Badge variant="outline">{users.length} pengguna ditampilkan</Badge>}
      />

      {/* Permintaan reset password */}
      {resetRequests.length > 0 ? (
        <section className="mb-5 rounded-2xl border border-sky-200 bg-sky-50 p-5">
          <h2 className="flex items-center gap-2 font-display font-bold text-sky-950">
            <KeyRound className="size-5" /> Permintaan Reset Password ({resetRequests.length})
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-sky-900">
            Layanan email belum dikonfigurasi. Tetapkan password baru untuk pengguna berikut, lalu sampaikan melalui saluran aman (mis. WhatsApp). Semua sesi pengguna tersebut otomatis diakhiri.
          </p>
          <ul className="mt-3 grid gap-2.5 md:grid-cols-2">
            {resetRequests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-white px-3.5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{r.userName}</p>
                  <p className="truncate text-xs text-muted">{r.email} · diajukan {formatDate(r.createdAt)}</p>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    setResetTarget(r);
                    setResetPassword("");
                    setResetError("");
                  }}
                >
                  <KeyRound className="size-3.5" /> Proses
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Filter */}
      <form onSubmit={applyFilter} className="mb-4 flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, email, nama toko, atau nomor HP…" className="pl-9" aria-label="Cari pengguna" />
        </div>
        <Select value={role} onChange={(e) => setRole(e.target.value)} className="sm:w-44" aria-label="Filter peran">
          <option value="">Semua Peran</option>
          <option value="customer">Pelanggan</option>
          <option value="mitra">Mitra</option>
          <option value="admin">Admin</option>
        </Select>
        <div className="flex gap-2">
          <Button type="submit">
            <Search className="size-4" /> Terapkan
          </Button>
          {(initialQuery || initialRole) && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setQ("");
                setRole("");
                router.push("/admin/users");
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </form>

      {users.length === 0 ? (
        <EmptyState title="Pengguna tidak ditemukan" description="Coba kata kunci lain atau ubah filter peran." />
      ) : (
        <ul className="space-y-3">
          {users.map((u) => {
            const isSelf = u.id === currentUserId;
            const isAdmin = u.role === "admin";
            const suspended = u.status === "suspended";
            return (
              <li key={u.id} className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-xs font-bold text-white", suspended ? "bg-slate-400" : "bg-primary")}>
                      {u.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink">
                        <span className="truncate">{u.name}</span>
                        {isSelf ? <Badge variant="outline">Anda</Badge> : null}
                        <Badge variant={ROLE_BADGE[u.role] ?? "outline"}>{ROLE_LABEL[u.role] ?? u.role}</Badge>
                        {u.plan !== "reguler" ? <Badge variant="accent">Paket {PLAN_LABEL[u.plan] ?? u.plan}</Badge> : null}
                        {suspended ? <Badge variant="danger">Ditangguhkan</Badge> : null}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted">{u.email} · {u.phone || "tanpa nomor"}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {u.storeName ? <>Toko: <span className="font-medium text-ink">{u.storeName}</span> · </> : null}
                        Bergabung {formatDate(u.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 text-sm">
                    <div className="text-right">
                      <p className="text-[11px] text-muted">Saldo</p>
                      <p className="font-bold text-ink">{formatRupiah(u.balance)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-muted">Poin</p>
                      <p className="font-bold text-ink">{formatNumber(u.points)}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap gap-2 border-t border-line pt-3.5">
                  <Button size="sm" variant="outline" onClick={() => openAction({ type: "balance", user: u })}>
                    <Wallet className="size-3.5" /> Sesuaikan Saldo
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openAction({ type: "points", user: u })}>
                    <Coins className="size-3.5" /> Sesuaikan Poin
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openAction({ type: "password", user: u })}>
                    <KeyRound className="size-3.5" /> Reset Password
                  </Button>
                  {!isAdmin ? (
                    <>
                      <Button
                        size="sm"
                        variant={suspended ? "secondary" : "outline"}
                        onClick={() => openAction({ type: "status", user: u })}
                        disabled={isSelf}
                        title={isSelf ? "Tidak dapat menangguhkan akun sendiri" : undefined}
                      >
                        {suspended ? <UserCheck className="size-3.5" /> : <Ban className="size-3.5" />}
                        {suspended ? "Aktifkan Kembali" : "Tangguhkan"}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger-outline"
                        className="sm:ml-auto"
                        onClick={() => openAction({ type: "delete", user: u })}
                        disabled={isSelf}
                        title={isSelf ? "Tidak dapat menghapus akun sendiri" : undefined}
                      >
                        <Trash2 className="size-3.5" /> Hapus Akun
                      </Button>
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Dialog aksi pengguna */}
      <Dialog open={Boolean(action)} onOpenChange={(open) => { if (!open && !busy) setAction(null); }}>
        <DialogContent className="max-w-md">
          {action ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {action.type === "balance"
                    ? "Sesuaikan Saldo Pengguna"
                    : action.type === "points"
                      ? "Sesuaikan Poin Pengguna"
                      : action.type === "password"
                        ? "Reset Password Pengguna"
                        : action.type === "status"
                          ? action.user.status === "suspended"
                            ? "Aktifkan Kembali Akun?"
                            : "Tangguhkan Akun?"
                          : "Hapus Akun Pengguna?"}
                </DialogTitle>
                <DialogDescription>
                  {action.user.name} · {action.user.email}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 px-6 py-5">
                {action.type === "balance" ? (
                  <>
                    <p className="rounded-xl bg-background px-3.5 py-2.5 text-xs leading-relaxed text-muted">
                      Saldo saat ini <strong className="text-ink">{formatRupiah(action.user.balance)}</strong>. Masukkan nominal positif untuk menambah, negatif untuk mengurangi. Setiap perubahan tercatat di ledger &amp; audit log.
                    </p>
                    <div>
                      <Label htmlFor="adj-balance">Nominal (Rp)</Label>
                      <Input id="adj-balance" type="number" step={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Contoh: 50000 atau -25000" autoFocus />
                    </div>
                    <div>
                      <Label htmlFor="adj-balance-note">Alasan</Label>
                      <Textarea id="adj-balance-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="Contoh: kompensasi keterlambatan pesanan." />
                    </div>
                  </>
                ) : null}

                {action.type === "points" ? (
                  <>
                    <p className="rounded-xl bg-background px-3.5 py-2.5 text-xs leading-relaxed text-muted">
                      Poin saat ini <strong className="text-ink">{formatNumber(action.user.points)} poin</strong>. Positif menambah, negatif mengurangi (tidak boleh membuat poin minus).
                    </p>
                    <div>
                      <Label htmlFor="adj-points">Jumlah Poin</Label>
                      <Input id="adj-points" type="number" step={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Contoh: 300 atau -150" autoFocus />
                    </div>
                    <div>
                      <Label htmlFor="adj-points-note">Alasan</Label>
                      <Textarea id="adj-points-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="Contoh: bonus event Ramadan." />
                    </div>
                  </>
                ) : null}

                {action.type === "password" ? (
                  <>
                    <p className="rounded-xl bg-background px-3.5 py-2.5 text-xs leading-relaxed text-muted">
                      Tetapkan password baru minimal 8 karakter. Semua sesi login pengguna ini akan diakhiri. Sampaikan password baru melalui saluran aman.
                    </p>
                    <div>
                      <Label htmlFor="admin-new-password">Password Baru</Label>
                      <Input id="admin-new-password" type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Minimal 8 karakter" autoComplete="off" autoFocus />
                    </div>
                  </>
                ) : null}

                {action.type === "status" ? (
                  <p className="rounded-xl bg-background px-3.5 py-2.5 text-xs leading-relaxed text-muted">
                    {action.user.status === "suspended"
                      ? "Akun akan diaktifkan kembali dan pengguna dapat masuk seperti biasa."
                      : "Akun akan ditangguhkan: pengguna tidak dapat masuk, semua sesi login diakhiri, dan produk mitra tidak dapat dipesan. Data & saldo tetap tersimpan."}
                  </p>
                ) : null}

                {action.type === "delete" ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
                    <p className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                      <span>
                        Akun akan dihapus permanen dari daftar (soft delete &amp; anonimisasi): email, nama, dan kontak dihapus, produk mitra dinonaktifkan, sesi diakhiri. Riwayat pesanan &amp; transaksi tetap tersimpan. Tindakan ini hanya dapat dilakukan bila saldo dan poin pengguna <strong>0</strong>.
                      </span>
                    </p>
                  </div>
                ) : null}

                {error ? (
                  <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
                    {error}
                  </p>
                ) : null}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setAction(null)} disabled={busy}>
                  Batal
                </Button>
                <Button
                  variant={action.type === "delete" || (action.type === "status" && action.user.status !== "suspended") ? "danger" : "default"}
                  onClick={() => void submitAction()}
                  disabled={busy}
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : action.type === "delete" ? <Trash2 className="size-4" /> : <ShieldCheck className="size-4" />}
                  {busy
                    ? "Memproses…"
                    : action.type === "balance"
                      ? "Simpan Saldo"
                      : action.type === "points"
                        ? "Simpan Poin"
                        : action.type === "password"
                          ? "Reset Password"
                          : action.type === "status"
                            ? action.user.status === "suspended"
                              ? "Aktifkan Kembali"
                              : "Ya, tangguhkan"
                            : "Ya, hapus akun"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Dialog reset password request */}
      <Dialog open={Boolean(resetTarget)} onOpenChange={(open) => { if (!open && !resetting) setResetTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Proses Permintaan Reset Password</DialogTitle>
            <DialogDescription>
              {resetTarget?.userName} · {resetTarget?.email}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 px-6 py-5">
            <p className="rounded-xl bg-background px-3.5 py-2.5 text-xs leading-relaxed text-muted">
              Buat password sementara minimal 8 karakter, sampaikan kepada pengguna melalui saluran aman, dan minta pengguna segera menggantinya di halaman Profil &amp; Keamanan.
            </p>
            <div>
              <Label htmlFor="reset-new-password">Password Baru</Label>
              <Input id="reset-new-password" type="text" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} placeholder="Minimal 8 karakter" autoComplete="off" />
            </div>
            {resetError ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">{resetError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetTarget(null)} disabled={resetting}>
              Batal
            </Button>
            <Button onClick={() => void submitResetRequest()} disabled={resetting}>
              {resetting ? <Loader2 className="size-4 animate-spin" /> : <UserCog className="size-4" />}
              {resetting ? "Memproses…" : "Selesaikan Reset"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
