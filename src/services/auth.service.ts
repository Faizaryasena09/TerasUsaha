import { getDb, transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import { hashPassword, isStrongEnoughPassword, verifyPassword } from "@/lib/auth/password";
import { BUSINESS } from "@/config/business";
import { addPoints, getOne, writeAudit } from "./ledger.service";
import { newId } from "@/lib/utils";
import type { SafeUser, User } from "@/types/models";
import { toSafeUser } from "@/lib/auth/session";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(email: string): string {
  return String(email || "").trim().toLowerCase();
}

function assertEmail(email: string): string {
  const normalized = normalizeEmail(email);
  if (!EMAIL_RE.test(normalized)) throw new AppError("INVALID_EMAIL", "Format email tidak valid.");
  return normalized;
}

function assertPassword(password: string): void {
  if (!isStrongEnoughPassword(password)) {
    throw new AppError(
      "WEAK_PASSWORD",
      "Password minimal 8 karakter dan mengandung huruf serta angka.",
    );
  }
}

export function findUserById(id: string): User | undefined {
  return getOne<User>(getDb(), "SELECT * FROM users WHERE id = ?", id);
}

export function findUserByEmail(email: string): User | undefined {
  return getOne<User>(getDb(), "SELECT * FROM users WHERE email = ?", normalizeEmail(email));
}

export function countUsersByRole(): { customers: number; mitras: number; admins: number } {
  const db = getDb();
  const rows = db
    .prepare("SELECT role, COUNT(*) AS c FROM users WHERE status = 'active' AND deletedAt IS NULL GROUP BY role")
    .all() as unknown as { role: string; c: number }[];
  const map = Object.fromEntries(rows.map((r) => [r.role, r.c]));
  return { customers: map.customer ?? 0, mitras: map.mitra ?? 0, admins: map.admin ?? 0 };
}

export interface RegisterCustomerInput {
  name: string;
  email: string;
  password: string;
  phone: string;
  address: string;
}

export function registerCustomer(input: RegisterCustomerInput): SafeUser {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const address = input.address.trim();
  const email = assertEmail(input.email);
  assertPassword(input.password);
  if (name.length < 2) throw new AppError("INVALID_NAME", "Nama lengkap minimal 2 karakter.");
  if (phone.length < 8) throw new AppError("INVALID_PHONE", "Nomor WhatsApp tidak valid.");
  if (address.length < 5) throw new AppError("INVALID_ADDRESS", "Alamat pengiriman minimal 5 karakter.");

  return transaction((db) => {
    const existing = getOne<{ id: string }>(db, "SELECT id FROM users WHERE email = ?", email);
    if (existing) throw new AppError("EMAIL_TAKEN", "Email sudah terdaftar. Silakan masuk atau gunakan email lain.");

    const id = newId("usr");
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO users (id, email, passwordHash, name, phone, address, role, status, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, 'customer', 'active', ?, ?)`,
    ).run(id, email, hashPassword(input.password), name, phone, address, now, now);

    addPoints(db, {
      userId: id,
      type: "registrasi",
      amount: BUSINESS.points.welcomeCustomer,
      referenceType: "user",
      referenceId: id,
      note: "Bonus poin pendaftaran pelanggan",
      createdAt: now,
    });

    return toSafeUser(getOne<User>(db, "SELECT * FROM users WHERE id = ?", id)!);
  });
}

export interface RegisterMitraInput {
  name: string;
  storeName: string;
  email: string;
  password: string;
  phone: string;
  locationText: string;
  lat?: number | null;
  lon?: number | null;
}

export function registerMitra(input: RegisterMitraInput): SafeUser {
  const name = input.name.trim();
  const storeName = input.storeName.trim();
  const phone = input.phone.trim();
  const locationText = input.locationText.trim();
  const email = assertEmail(input.email);
  assertPassword(input.password);
  if (name.length < 2) throw new AppError("INVALID_NAME", "Nama pemilik minimal 2 karakter.");
  if (storeName.length < 2) throw new AppError("INVALID_STORE", "Nama usaha minimal 2 karakter.");
  if (phone.length < 8) throw new AppError("INVALID_PHONE", "Nomor WhatsApp tidak valid.");
  if (locationText.length < 5) throw new AppError("INVALID_LOCATION", "Alamat usaha minimal 5 karakter.");

  const lat = input.lat ?? -7.797;
  const lon = input.lon ?? 110.37;
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
    throw new AppError("INVALID_COORDINATES", "Koordinat lokasi tidak valid.");
  }

  return transaction((db) => {
    const existing = getOne<{ id: string }>(db, "SELECT id FROM users WHERE email = ?", email);
    if (existing) throw new AppError("EMAIL_TAKEN", "Email sudah terdaftar. Silakan masuk atau gunakan email lain.");

    const id = newId("usr");
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO users (id, email, passwordHash, name, phone, address, role, status,
                          storeName, storeDesc, locationText, lat, lon, openTime, closeTime, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, 'mitra', 'active', ?, ?, ?, ?, ?, '08:00', '21:00', ?, ?)`,
    ).run(
      id,
      email,
      hashPassword(input.password),
      name,
      phone,
      locationText,
      storeName,
      "Usaha lokal yang tumbuh bersama TerasUsaha.",
      locationText,
      lat,
      lon,
      now,
      now,
    );

    addPoints(db, {
      userId: id,
      type: "registrasi",
      amount: BUSINESS.points.welcomeMitra,
      referenceType: "user",
      referenceId: id,
      note: "Bonus poin pendaftaran mitra",
      createdAt: now,
    });

    return toSafeUser(getOne<User>(db, "SELECT * FROM users WHERE id = ?", id)!);
  });
}

/** Login email/password. Mengembalikan user aktif atau melempar AppError. */
export function authenticateWithPassword(emailInput: string, password: string): SafeUser {
  const email = normalizeEmail(emailInput);
  const user = getOne<User>(getDb(), "SELECT * FROM users WHERE email = ?", email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new AppError("INVALID_CREDENTIALS", "Email atau password salah.");
  }
  if (user.status === "suspended") {
    throw new AppError("ACCOUNT_SUSPENDED", "Akun Anda sedang dinonaktifkan. Hubungi admin TerasUsaha.");
  }
  if (user.status !== "active" || user.deletedAt) {
    throw new AppError("ACCOUNT_INACTIVE", "Akun tidak aktif.");
  }
  return toSafeUser(user);
}

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
}

/**
 * Login/registrasi via Google.
 * - Email sudah terdaftar → tautkan googleId lalu masuk.
 * - Belum terdaftar → buat akun pelanggan baru (tanpa password) dan minta onboarding.
 */
export function loginWithGoogle(profile: GoogleProfile): { user: SafeUser; needsOnboarding: boolean; isNew: boolean } {
  const email = assertEmail(profile.email);
  return transaction((db) => {
    let user = getOne<User>(db, "SELECT * FROM users WHERE googleId = ?", profile.googleId);
    if (!user) user = getOne<User>(db, "SELECT * FROM users WHERE email = ?", email);

    if (user) {
      if (user.status === "suspended") {
        throw new AppError("ACCOUNT_SUSPENDED", "Akun Anda sedang dinonaktifkan. Hubungi admin TerasUsaha.");
      }
      if (user.status !== "active" || user.deletedAt) {
        throw new AppError("ACCOUNT_INACTIVE", "Akun tidak aktif.");
      }
      const now = new Date().toISOString();
      db.prepare(
        `UPDATE users SET googleId = COALESCE(googleId, ?), avatarUrl = COALESCE(avatarUrl, ?), updatedAt = ? WHERE id = ?`,
      ).run(profile.googleId, profile.avatarUrl ?? null, now, user.id);
      const fresh = getOne<User>(db, "SELECT * FROM users WHERE id = ?", user.id)!;
      const needsOnboarding = fresh.role === "customer" && (!fresh.phone || !fresh.address);
      return { user: toSafeUser(fresh), needsOnboarding, isNew: false };
    }

    const id = newId("usr");
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO users (id, email, passwordHash, googleId, name, role, status, avatarUrl, createdAt, updatedAt)
       VALUES (?, ?, NULL, ?, ?, 'customer', 'active', ?, ?, ?)`,
    ).run(id, email, profile.googleId, profile.name?.trim() || email.split("@")[0], profile.avatarUrl ?? null, now, now);

    addPoints(db, {
      userId: id,
      type: "registrasi",
      amount: BUSINESS.points.welcomeCustomer,
      referenceType: "user",
      referenceId: id,
      note: "Bonus poin pendaftaran pelanggan (Google)",
      createdAt: now,
    });

    return {
      user: toSafeUser(getOne<User>(db, "SELECT * FROM users WHERE id = ?", id)!),
      needsOnboarding: true,
      isNew: true,
    };
  });
}

export interface OnboardingInput {
  name: string;
  phone: string;
  address: string;
  /** Opsional: pelanggan Google dapat sekaligus mendaftar sebagai mitra. */
  becomeMitra?: boolean;
  storeName?: string;
  storeDesc?: string;
  locationText?: string;
  lat?: number | null;
  lon?: number | null;
}

export function completeOnboarding(userId: string, input: OnboardingInput): SafeUser {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const address = input.address.trim();
  if (name.length < 2) throw new AppError("INVALID_NAME", "Nama lengkap minimal 2 karakter.");
  if (phone.length < 8) throw new AppError("INVALID_PHONE", "Nomor WhatsApp tidak valid.");
  if (address.length < 5) throw new AppError("INVALID_ADDRESS", "Alamat minimal 5 karakter.");

  return transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId);
    if (!user) throw new AppError("USER_NOT_FOUND", "Pengguna tidak ditemukan.", 404);
    const now = new Date().toISOString();
    const update: Record<string, string | number | null> = { name, phone, address, updatedAt: now };

    if (input.becomeMitra && user.role === "customer") {
      const storeName = (input.storeName ?? "").trim();
      const locationText = (input.locationText ?? address).trim();
      if (storeName.length < 2) throw new AppError("INVALID_STORE", "Nama usaha minimal 2 karakter.");
      const lat = input.lat ?? -7.797;
      const lon = input.lon ?? 110.37;
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
        throw new AppError("INVALID_COORDINATES", "Koordinat lokasi tidak valid.");
      }
      update.role = "mitra";
      update.storeName = storeName;
      update.storeDesc = (input.storeDesc ?? "Usaha lokal yang tumbuh bersama TerasUsaha.").trim();
      update.locationText = locationText;
      update.lat = lat;
      update.lon = lon;
    }

    const keys = Object.keys(update);
    db.prepare(`UPDATE users SET ${keys.map((k) => `"${k}" = ?`).join(", ")} WHERE id = ?`).run(
      ...keys.map((k) => update[k]),
      userId,
    );
    return toSafeUser(getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId)!);
  });
}

export function updateProfile(
  userId: string,
  input: { name: string; phone: string; address: string },
): SafeUser {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const address = input.address.trim();
  if (name.length < 2) throw new AppError("INVALID_NAME", "Nama lengkap minimal 2 karakter.");
  if (phone.length < 8) throw new AppError("INVALID_PHONE", "Nomor WhatsApp tidak valid.");
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare("UPDATE users SET name = ?, phone = ?, address = ?, updatedAt = ? WHERE id = ?").run(
    name,
    phone,
    address,
    now,
    userId,
  );
  const user = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId);
  if (!user) throw new AppError("USER_NOT_FOUND", "Pengguna tidak ditemukan.", 404);
  return toSafeUser(user);
}

export function changePassword(userId: string, currentPassword: string, newPassword: string): void {
  assertPassword(newPassword);
  transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId);
    if (!user) throw new AppError("USER_NOT_FOUND", "Pengguna tidak ditemukan.", 404);
    if (user.passwordHash && !verifyPassword(currentPassword, user.passwordHash)) {
      throw new AppError("INVALID_CURRENT_PASSWORD", "Password saat ini salah.");
    }
    db.prepare("UPDATE users SET passwordHash = ?, updatedAt = ? WHERE id = ?").run(
      hashPassword(newPassword),
      new Date().toISOString(),
      userId,
    );
  });
}

/** Admin menetapkan password baru untuk pengguna lain (semua sesi pengguna tersebut diakhiri). */
export function adminSetPassword(actor: { id: string; name: string }, userId: string, newPassword: string): void {
  assertPassword(newPassword);
  transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId);
    if (!user || user.deletedAt) throw new AppError("USER_NOT_FOUND", "Pengguna tidak ditemukan.", 404);
    db.prepare("UPDATE users SET passwordHash = ?, updatedAt = ? WHERE id = ?").run(
      hashPassword(newPassword),
      new Date().toISOString(),
      userId,
    );
    db.prepare("DELETE FROM sessions WHERE userId = ?").run(userId);
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: "reset_password",
      targetType: "user",
      targetId: userId,
      detail: `Password direset untuk ${user.email}`,
    });
  });
}

/** Permintaan reset password mandiri (diproses admin karena layanan email belum dikonfigurasi). */
export function requestPasswordReset(emailInput: string): { requested: boolean } {
  const email = normalizeEmail(emailInput);
  if (!EMAIL_RE.test(email)) throw new AppError("INVALID_EMAIL", "Format email tidak valid.");
  const db = getDb();
  const user = getOne<User>(db, "SELECT * FROM users WHERE email = ?", email);
  if (!user || user.status !== "active" || user.deletedAt) {
    // Respons generik agar tidak membocorkan keberadaan email.
    return { requested: false };
  }
  const pending = getOne<{ id: string }>(
    db,
    "SELECT id FROM password_reset_requests WHERE userId = ? AND status = 'menunggu'",
    user.id,
  );
  if (!pending) {
    db.prepare(
      "INSERT INTO password_reset_requests (id, userId, email, status, createdAt) VALUES (?, ?, ?, 'menunggu', ?)",
    ).run(newId("rst"), user.id, email, new Date().toISOString());
  }
  return { requested: true };
}

export function resolvePasswordReset(
  actor: { id: string; name: string },
  requestId: string,
  newPassword: string,
): void {
  assertPassword(newPassword);
  transaction((db) => {
    const request = getOne<{ id: string; userId: string; status: string }>(
      db,
      "SELECT * FROM password_reset_requests WHERE id = ?",
      requestId,
    );
    if (!request) throw new AppError("REQUEST_NOT_FOUND", "Permintaan reset tidak ditemukan.", 404);
    if (request.status !== "menunggu") throw new AppError("REQUEST_DONE", "Permintaan reset sudah diproses.");

    const now = new Date().toISOString();
    db.prepare("UPDATE users SET passwordHash = ?, updatedAt = ? WHERE id = ?").run(
      hashPassword(newPassword),
      now,
      request.userId,
    );
    db.prepare("DELETE FROM sessions WHERE userId = ?").run(request.userId);
    db.prepare(
      "UPDATE password_reset_requests SET status = 'selesai', resolvedAt = ?, resolvedBy = ? WHERE id = ?",
    ).run(now, actor.id, requestId);
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: "reset_password_request",
      targetType: "user",
      targetId: request.userId,
      detail: `Permintaan reset ${requestId} diselesaikan`,
    });
  });
}
