import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { addDaysIso, getDb, nowIso } from "@/lib/db/connection";
import type { SafeUser, User } from "@/types/models";
import type { UserRole } from "@/constants/status";
import { maybeRunMaintenance } from "@/services/maintenance.service";
import { getOne } from "@/services/ledger.service";

export const SESSION_COOKIE = "teras_session";
const SESSION_TTL_DAYS = 30;

export function toSafeUser(user: User): SafeUser {
  const safe: Partial<User> = { ...user };
  delete safe.passwordHash;
  return safe as SafeUser;
}

/** Membuat sesi baru di database dan memasang cookie httpOnly (hanya dari action/route handler). */
export async function establishSession(userId: string): Promise<void> {
  const db = getDb();
  const token = randomBytes(32).toString("hex");
  const expiresAt = addDaysIso(new Date(), SESSION_TTL_DAYS);
  db.prepare("INSERT INTO sessions (token, userId, expiresAt, createdAt) VALUES (?, ?, ?, ?)").run(
    token,
    userId,
    expiresAt,
    nowIso(),
  );
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  });
}

/** Menghapus sesi aktif di database dan cookie. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      getDb().prepare("DELETE FROM sessions WHERE token = ?").run(token);
    } catch {
      // abaikan
    }
  }
  store.delete(SESSION_COOKIE);
}

/**
 * Pengguna saat ini (dibaca dari cookie sesi → database, bukan dari state klien).
 * Di-cache per request agar layout & page tidak mengulang query.
 */
export const getCurrentUser = cache(async (): Promise<SafeUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = getDb();
  const row = getOne<User & { sessionExpiresAt: string }>(
    db,
    `SELECT u.*, s.expiresAt AS sessionExpiresAt
     FROM sessions s JOIN users u ON u.id = s.userId
     WHERE s.token = ?`,
    token,
  );
  if (!row) return null;

  if (new Date(row.sessionExpiresAt).getTime() <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }
  if (row.status !== "active" || row.deletedAt) return null;

  maybeRunMaintenance();

  const fresh = getOne<User>(db, "SELECT * FROM users WHERE id = ?", row.id);
  if (!fresh || fresh.status !== "active") return null;
  return toSafeUser(fresh);
});

export async function requireUser(nextPath?: string): Promise<SafeUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  }
  return user;
}

export async function requireRole(roles: UserRole[], nextPath?: string): Promise<SafeUser> {
  const user = await requireUser(nextPath);
  if (!roles.includes(user.role)) {
    redirect("/");
  }
  return user;
}

/** Sesi pengguna untuk Server Actions: null bila belum login (tanpa redirect). */
export async function getActionUser(): Promise<SafeUser | null> {
  return getCurrentUser();
}
