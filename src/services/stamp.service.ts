import { getDb, transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import { getOne, getAll, writeAudit } from "./ledger.service";
import { newId } from "@/lib/utils";
import type { SafeUser, User } from "@/types/models";
import { toSafeUser } from "@/lib/auth/session";

export type StampSource = "manual" | "order" | "admin" | "redeem";

export interface StampProgram {
  id: string;
  mitraId: string;
  name: string;
  stampTarget: number;
  rewardNote: string;
  isActive: number;
  createdAt: string;
  updatedAt: string;
}

export interface StampCard {
  id: string;
  programId: string;
  mitraId: string;
  customerId: string;
  stamps: number;
  rewardsRedeemed: number;
  createdAt: string;
  updatedAt: string;
}

export interface StampCardView extends StampCard {
  storeName: string;
  storeSlug: string | null;
  storePhoto: string | null;
  programName: string;
  stampTarget: number;
  rewardNote: string;
  customerName: string;
  customerPhone: string;
  customerMemberCode: string | null;
}

export interface StampEntry {
  id: string;
  cardId: string;
  mitraId: string;
  customerId: string;
  delta: number;
  stampsAfter: number;
  source: StampSource;
  note: string | null;
  actorId: string | null;
  actorName: string;
  createdAt: string;
}

function randomCode(prefix: string, len = 6): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}${out}`;
}

export function ensureMemberCode(userId: string): string {
  return transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId);
    if (!user) throw new AppError("USER_NOT_FOUND", "Akun tidak ditemukan.", 404);
    if (user.memberCode) return user.memberCode;
    for (let i = 0; i < 20; i++) {
      const code = randomCode("TU", 7);
      const taken = getOne<{ id: string }>(db, "SELECT id FROM users WHERE memberCode = ?", code);
      if (taken) continue;
      db.prepare("UPDATE users SET memberCode = ?, updatedAt = ? WHERE id = ?").run(code, new Date().toISOString(), userId);
      return code;
    }
    throw new AppError("CODE_GEN_FAILED", "Gagal membuat kode member. Coba lagi.");
  });
}

export function ensureInviteCode(userId: string): string {
  return transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId);
    if (!user) throw new AppError("USER_NOT_FOUND", "Akun tidak ditemukan.", 404);
    if (user.inviteCode) return user.inviteCode;
    for (let i = 0; i < 20; i++) {
      const code = randomCode("INV", 6);
      const taken = getOne<{ id: string }>(db, "SELECT id FROM users WHERE inviteCode = ?", code);
      if (taken) continue;
      db.prepare("UPDATE users SET inviteCode = ?, updatedAt = ? WHERE id = ?").run(code, new Date().toISOString(), userId);
      return code;
    }
    throw new AppError("CODE_GEN_FAILED", "Gagal membuat kode undangan. Coba lagi.");
  });
}

export function getOrCreateStampProgram(mitraId: string): StampProgram {
  return transaction((db) => {
    const existing = getOne<StampProgram>(db, "SELECT * FROM stamp_programs WHERE mitraId = ?", mitraId);
    if (existing) return existing;
    const mitra = getOne<User>(db, "SELECT * FROM users WHERE id = ? AND role = 'mitra'", mitraId);
    if (!mitra) throw new AppError("STORE_NOT_FOUND", "Toko mitra tidak ditemukan.", 404);
    const now = new Date().toISOString();
    const id = newId("stp");
    const name = `Stempel ${mitra.storeName || mitra.name}`;
    db.prepare(
      `INSERT INTO stamp_programs (id, mitraId, name, stampTarget, rewardNote, isActive, createdAt, updatedAt)
       VALUES (?, ?, ?, 10, 'Hadiah spesial dari toko', 1, ?, ?)`,
    ).run(id, mitraId, name, now, now);
    return getOne<StampProgram>(db, "SELECT * FROM stamp_programs WHERE id = ?", id)!;
  });
}

export function updateStampProgram(mitraId: string, input: { name: string; stampTarget: number; rewardNote: string; isActive: boolean }): StampProgram {
  const name = input.name.trim();
  const rewardNote = input.rewardNote.trim();
  const stampTarget = Math.floor(Number(input.stampTarget));
  if (name.length < 2) throw new AppError("INVALID_NAME", "Nama program stempel minimal 2 karakter.");
  if (!Number.isFinite(stampTarget) || stampTarget < 2 || stampTarget > 50) {
    throw new AppError("INVALID_TARGET", "Target stempel harus antara 2 sampai 50.");
  }
  return transaction((db) => {
    const program = getOrCreateStampProgram(mitraId);
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE stamp_programs SET name = ?, stampTarget = ?, rewardNote = ?, isActive = ?, updatedAt = ? WHERE id = ? AND mitraId = ?",
    ).run(name, stampTarget, rewardNote, input.isActive ? 1 : 0, now, program.id, mitraId);
    return getOne<StampProgram>(db, "SELECT * FROM stamp_programs WHERE id = ?", program.id)!;
  });
}

export function getStampProgramByMitra(mitraId: string): StampProgram | undefined {
  return getOne<StampProgram>(getDb(), "SELECT * FROM stamp_programs WHERE mitraId = ?", mitraId);
}

export function listStampProgramsForCustomer(customerId: string): StampCardView[] {
  return getAll<StampCardView>(
    getDb(),
    `SELECT sc.*, sp.name AS programName, sp.stampTarget, sp.rewardNote,
            u.storeName, u.storeSlug, u.storePhoto,
            c.name AS customerName, c.phone AS customerPhone, c.memberCode AS customerMemberCode
     FROM stamp_cards sc
     JOIN stamp_programs sp ON sp.id = sc.programId
     JOIN users u ON u.id = sc.mitraId
     JOIN users c ON c.id = sc.customerId
     WHERE sc.customerId = ?
     ORDER BY sc.updatedAt DESC`,
    customerId,
  );
}

export function listStampCardsForMitra(mitraId: string): StampCardView[] {
  return getAll<StampCardView>(
    getDb(),
    `SELECT sc.*, sp.name AS programName, sp.stampTarget, sp.rewardNote,
            u.storeName, u.storeSlug, u.storePhoto,
            c.name AS customerName, c.phone AS customerPhone, c.memberCode AS customerMemberCode
     FROM stamp_cards sc
     JOIN stamp_programs sp ON sp.id = sc.programId
     JOIN users u ON u.id = sc.mitraId
     JOIN users c ON c.id = sc.customerId
     WHERE sc.mitraId = ?
     ORDER BY sc.updatedAt DESC
     LIMIT 200`,
    mitraId,
  );
}

export function getMemberPublicProfile(code: string): { user: SafeUser; cards: StampCardView[] } | null {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  const db = getDb();
  const user = getOne<User>(db, "SELECT * FROM users WHERE memberCode = ? AND status = 'active' AND deletedAt IS NULL", normalized);
  if (!user) return null;
  const cards = listStampProgramsForCustomer(user.id);
  return { user: toSafeUser(user), cards };
}

function normalizePhone(value: string): string {
  return value.replace(/[^0-9+]/g, "").replace(/^\+/, "");
}

export function findMemberByIdentifier(identifier: string): User | undefined {
  const raw = identifier.trim();
  if (!raw) return undefined;
  const db = getDb();
  const byCode = getOne<User>(db, "SELECT * FROM users WHERE UPPER(memberCode) = UPPER(?) AND status = 'active' AND deletedAt IS NULL", raw);
  if (byCode) return byCode;

  const digits = normalizePhone(raw);
  if (digits.length >= 8) {
    const byPhone = getOne<User>(
      db,
      "SELECT * FROM users WHERE REPLACE(REPLACE(REPLACE(phone,' ',''),'-',''),'+','') = ? AND status = 'active' AND deletedAt IS NULL",
      digits,
    );
    if (byPhone) return byPhone;
  }

  const nameQuery = raw.replace(/^@/, "").trim();
  if (nameQuery.length >= 2) {
    const byName = getAll<User>(
      db,
      "SELECT * FROM users WHERE status = 'active' AND deletedAt IS NULL AND role IN ('customer','mitra') AND LOWER(name) LIKE LOWER(?) ORDER BY createdAt DESC LIMIT 5",
      `%${nameQuery}%`,
    );
    if (byName.length === 1) return byName[0];
    // exact match preferred
    const exact = byName.find((u) => u.name.toLowerCase() === nameQuery.toLowerCase());
    if (exact) return exact;
    if (byName.length > 1) {
      throw new AppError("AMBIGUOUS_MEMBER", "Ditemukan lebih dari satu member dengan nama mirip. Gunakan nomor HP atau kode member.");
    }
  }
  return undefined;
}

function getOrCreateStampCard(db: ReturnType<typeof getDb>, program: StampProgram, customerId: string): StampCard {
  const existing = getOne<StampCard>(db, "SELECT * FROM stamp_cards WHERE programId = ? AND customerId = ?", program.id, customerId);
  if (existing) return existing;
  const now = new Date().toISOString();
  const id = newId("stc");
  db.prepare(
    `INSERT INTO stamp_cards (id, programId, mitraId, customerId, stamps, rewardsRedeemed, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, 0, 0, ?, ?)`,
  ).run(id, program.id, program.mitraId, customerId, now, now);
  return getOne<StampCard>(db, "SELECT * FROM stamp_cards WHERE id = ?", id)!;
}

export interface AddStampInput {
  mitraId: string;
  actorId: string;
  actorName: string;
  identifier: string;
  delta?: number; // default 1
  source?: StampSource;
  note?: string;
}

export function addStampForMember(input: AddStampInput): { card: StampCardView; member: SafeUser; rewardEarned: boolean } {
  const delta = Math.floor(Number(input.delta ?? 1));
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 20) {
    throw new AppError("INVALID_DELTA", "Jumlah stempel tidak valid.");
  }
  return transaction((db) => {
    const program = getOrCreateStampProgram(input.mitraId);
    if (!program.isActive && delta > 0) {
      throw new AppError("PROGRAM_INACTIVE", "Program stempel toko ini sedang tidak aktif.");
    }
    const member = findMemberByIdentifier(input.identifier);
    if (!member) throw new AppError("MEMBER_NOT_FOUND", "Member tidak ditemukan. Cek nama, nomor HP, atau kode member.");
    if (member.role === "admin") throw new AppError("INVALID_MEMBER", "Akun admin tidak dapat dipakai sebagai member stempel.");

    ensureMemberCodeRow(db, member.id);
    const freshMember = getOne<User>(db, "SELECT * FROM users WHERE id = ?", member.id)!;

    const card = getOrCreateStampCard(db, program, member.id);
    const nextStampsRaw = card.stamps + delta;
    if (nextStampsRaw < 0) throw new AppError("INVALID_STAMP", "Jumlah stempel tidak boleh kurang dari nol.");

    let nextStamps = nextStampsRaw;
    let rewardsRedeemed = card.rewardsRedeemed;
    let rewardEarned = false;
    if (delta > 0 && nextStamps >= program.stampTarget) {
      // keep remainder, count reward
      const earned = Math.floor(nextStamps / program.stampTarget);
      rewardsRedeemed += earned;
      nextStamps = nextStamps % program.stampTarget;
      rewardEarned = earned > 0;
    }

    const now = new Date().toISOString();
    db.prepare("UPDATE stamp_cards SET stamps = ?, rewardsRedeemed = ?, updatedAt = ? WHERE id = ?").run(nextStamps, rewardsRedeemed, now, card.id);
    const entryId = newId("ste");
    db.prepare(
      `INSERT INTO stamp_entries (id, cardId, mitraId, customerId, delta, stampsAfter, source, note, actorId, actorName, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(entryId, card.id, input.mitraId, member.id, delta, nextStamps, input.source ?? "manual", input.note?.trim() || null, input.actorId, input.actorName, now);

    const view = getOne<StampCardView>(
      db,
      `SELECT sc.*, sp.name AS programName, sp.stampTarget, sp.rewardNote,
              u.storeName, u.storeSlug, u.storePhoto,
              c.name AS customerName, c.phone AS customerPhone, c.memberCode AS customerMemberCode
       FROM stamp_cards sc
       JOIN stamp_programs sp ON sp.id = sc.programId
       JOIN users u ON u.id = sc.mitraId
       JOIN users c ON c.id = sc.customerId
       WHERE sc.id = ?`,
      card.id,
    )!;

    return { card: view, member: toSafeUser(freshMember), rewardEarned };
  });
}

function ensureMemberCodeRow(db: ReturnType<typeof getDb>, userId: string): string {
  const user = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId);
  if (!user) throw new AppError("USER_NOT_FOUND", "Akun tidak ditemukan.", 404);
  if (user.memberCode) return user.memberCode;
  for (let i = 0; i < 20; i++) {
    const code = randomCode("TU", 7);
    const taken = getOne<{ id: string }>(db, "SELECT id FROM users WHERE memberCode = ?", code);
    if (taken) continue;
    db.prepare("UPDATE users SET memberCode = ?, updatedAt = ? WHERE id = ?").run(code, new Date().toISOString(), userId);
    return code;
  }
  throw new AppError("CODE_GEN_FAILED", "Gagal membuat kode member.");
}

export function resetStampCardForAdmin(actor: SafeUser, cardId: string): void {
  transaction((db) => {
    const card = getOne<StampCard>(db, "SELECT * FROM stamp_cards WHERE id = ?", cardId);
    if (!card) throw new AppError("NOT_FOUND", "Kartu stempel tidak ditemukan.", 404);
    const now = new Date().toISOString();
    db.prepare("UPDATE stamp_cards SET stamps = 0, rewardsRedeemed = 0, updatedAt = ? WHERE id = ?").run(now, cardId);
    const entryId = newId("ste");
    db.prepare(
      `INSERT INTO stamp_entries (id, cardId, mitraId, customerId, delta, stampsAfter, source, note, actorId, actorName, createdAt)
       VALUES (?, ?, ?, ?, 0, 0, 'admin', 'Progres stempel direset admin.', ?, ?, ?)`,
    ).run(entryId, card.id, card.mitraId, card.customerId, actor.id, actor.name, now);
    writeAudit(db, { actorId: actor.id, actorName: actor.name, action: "stamp.reset", targetType: "stamp_card", targetId: cardId, detail: `Reset kartu stempel ${cardId}` });
  });
}

export function listStampEntries(cardId: string, limit = 30): StampEntry[] {
  return getAll<StampEntry>(getDb(), "SELECT * FROM stamp_entries WHERE cardId = ? ORDER BY createdAt DESC LIMIT ?", cardId, limit);
}

export function listRecentStampEntriesForMitra(mitraId: string, limit = 30): (StampEntry & { customerName: string; customerMemberCode: string | null })[] {
  return getAll<StampEntry & { customerName: string; customerMemberCode: string | null }>(
    getDb(),
    `SELECT se.*, u.name AS customerName, u.memberCode AS customerMemberCode
     FROM stamp_entries se JOIN users u ON u.id = se.customerId
     WHERE se.mitraId = ? ORDER BY se.createdAt DESC LIMIT ?`,
    mitraId,
    limit,
  );
}

export function awardStampForCompletedOrder(db: ReturnType<typeof getDb>, input: { orderId: string; mitraId: string; customerId: string; actorName?: string }) {
  // ensure program exists; if inactive, skip silently
  let program = getOne<StampProgram>(db, "SELECT * FROM stamp_programs WHERE mitraId = ?", input.mitraId);
  if (!program) {
    // auto-create default program for mitra so auto-stamp works
    const mitra = getOne<User>(db, "SELECT * FROM users WHERE id = ? AND role = 'mitra'", input.mitraId);
    if (!mitra) return;
    const now = new Date().toISOString();
    const id = newId("stp");
    db.prepare(`INSERT INTO stamp_programs (id, mitraId, name, stampTarget, rewardNote, isActive, createdAt, updatedAt) VALUES (?, ?, ?, 10, 'Hadiah spesial dari toko', 1, ?, ?)`)
      .run(id, input.mitraId, `Stempel ${mitra.storeName || mitra.name}`, now, now);
    program = getOne<StampProgram>(db, "SELECT * FROM stamp_programs WHERE id = ?", id)!;
  }
  if (!program.isActive) return;

  // avoid duplicate award for same order
  const dup = getOne<{ id: string }>(db, "SELECT id FROM stamp_entries WHERE note = ? AND customerId = ? AND mitraId = ? LIMIT 1", `order:${input.orderId}`, input.customerId, input.mitraId);
  if (dup) return;

  ensureMemberCodeRow(db, input.customerId);
  const card = getOrCreateStampCard(db, program, input.customerId);
  const nextStampsRaw = card.stamps + 1;
  let nextStamps = nextStampsRaw;
  let rewardsRedeemed = card.rewardsRedeemed;
  if (nextStamps >= program.stampTarget) {
    const earned = Math.floor(nextStamps / program.stampTarget);
    rewardsRedeemed += earned;
    nextStamps = nextStamps % program.stampTarget;
  }
  const now = new Date().toISOString();
  db.prepare("UPDATE stamp_cards SET stamps = ?, rewardsRedeemed = ?, updatedAt = ? WHERE id = ?").run(nextStamps, rewardsRedeemed, now, card.id);
  const entryId = newId("ste");
  db.prepare(
    `INSERT INTO stamp_entries (id, cardId, mitraId, customerId, delta, stampsAfter, source, note, actorId, actorName, createdAt)
     VALUES (?, ?, ?, ?, 1, ?, 'order', ?, NULL, ?, ?)`,
  ).run(entryId, card.id, input.mitraId, input.customerId, nextStamps, `order:${input.orderId}`, input.actorName ?? "Sistem", now);
}

export function findMemberCandidates(query: string): SafeUser[] {
  const raw = query.trim().replace(/^@/, "");
  if (raw.length < 2) return [];
  const db = getDb();
  const digits = normalizePhone(raw);
  const rows = getAll<User>(
    db,
    `SELECT * FROM users
     WHERE status = 'active' AND deletedAt IS NULL AND role IN ('customer','mitra')
       AND (
         UPPER(memberCode) = UPPER(?)
         OR LOWER(name) LIKE LOWER(?)
         OR REPLACE(REPLACE(REPLACE(phone,' ',''),'-',''),'+','') LIKE ?
         OR LOWER(email) = LOWER(?)
       )
     ORDER BY name ASC LIMIT 8`,
    raw,
    `%${raw}%`,
    `%${digits}%`,
    raw,
  );
  return rows.map(toSafeUser);
}

export function getStampCardByMemberCodeForMitra(mitraId: string, memberCode: string): StampCardView | null {
  const db = getDb();
  const user = getOne<User>(db, "SELECT * FROM users WHERE UPPER(memberCode) = UPPER(?) AND status = 'active' AND deletedAt IS NULL", memberCode.trim());
  if (!user) return null;
  const program = getOne<StampProgram>(db, "SELECT * FROM stamp_programs WHERE mitraId = ?", mitraId);
  if (!program) return null;
  const card = getOne<StampCard>(db, "SELECT * FROM stamp_cards WHERE programId = ? AND customerId = ?", program.id, user.id);
  if (!card) {
    // return a virtual empty view
    const mitra = getOne<User>(db, "SELECT * FROM users WHERE id = ?", mitraId);
    return {
      id: "",
      programId: program.id,
      mitraId,
      customerId: user.id,
      stamps: 0,
      rewardsRedeemed: 0,
      createdAt: "",
      updatedAt: "",
      storeName: mitra?.storeName ?? mitra?.name ?? "Toko",
      storeSlug: mitra?.storeSlug ?? null,
      storePhoto: mitra?.storePhoto ?? null,
      programName: program.name,
      stampTarget: program.stampTarget,
      rewardNote: program.rewardNote,
      customerName: user.name,
      customerPhone: user.phone,
      customerMemberCode: user.memberCode,
    };
  }
  return getOne<StampCardView>(
    db,
    `SELECT sc.*, sp.name AS programName, sp.stampTarget, sp.rewardNote,
            u.storeName, u.storeSlug, u.storePhoto,
            c.name AS customerName, c.phone AS customerPhone, c.memberCode AS customerMemberCode
     FROM stamp_cards sc
     JOIN stamp_programs sp ON sp.id = sc.programId
     JOIN users u ON u.id = sc.mitraId
     JOIN users c ON c.id = sc.customerId
     WHERE sc.id = ?`,
    card.id,
  ) ?? null;
}

export function listAllStampCardsForAdmin(limit = 300): StampCardView[] {
  return getAll<StampCardView>(
    getDb(),
    `SELECT sc.*, sp.name AS programName, sp.stampTarget, sp.rewardNote,
            u.storeName, u.storeSlug, u.storePhoto,
            c.name AS customerName, c.phone AS customerPhone, c.memberCode AS customerMemberCode
     FROM stamp_cards sc
     JOIN stamp_programs sp ON sp.id = sc.programId
     JOIN users u ON u.id = sc.mitraId
     JOIN users c ON c.id = sc.customerId
     ORDER BY sc.updatedAt DESC
     LIMIT ?`,
    limit,
  );
}

export function listAllMembersForAdmin(limit = 300): (SafeUser & { stampCardCount: number })[] {
  const rows = getAll<User & { stampCardCount: number }>(
    getDb(),
    `SELECT u.*, (SELECT COUNT(*) FROM stamp_cards sc WHERE sc.customerId = u.id) AS stampCardCount
     FROM users u
     WHERE u.status = 'active' AND u.deletedAt IS NULL AND u.role IN ('customer','mitra')
     ORDER BY u.createdAt DESC
     LIMIT ?`,
    limit,
  );
  return rows.map((r) => ({ ...toSafeUser(r), stampCardCount: r.stampCardCount }));
}
