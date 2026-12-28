import { randomUUID } from "node:crypto";
import { getDb, nowIso, transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import type { UserRole } from "@/constants/status";

export interface ChatPartner {
  id: string;
  name: string;
  role: UserRole;
  storeName: string | null;
  avatarUrl: string | null;
  lastActiveAt: string | null;
}

export type ChatMessageKind = "text" | "image" | "file" | "location";

export interface ChatMessageView {
  id: string;
  threadId: string;
  senderId: string;
  kind: ChatMessageKind;
  body: string;
  fileUrl: string | null;
  fileName: string | null;
  fileMime: string | null;
  fileSize: number | null;
  lat: number | null;
  lon: number | null;
  createdAt: string;
  readAt: string | null;
  replyToId: string | null;
  replyBody: string | null;
  replySenderName: string | null;
}

export interface ChatThreadView {
  id: string;
  other: ChatPartner;
  lastMessage: ChatMessageView | null;
  unreadCount: number;
  updatedAt: string;
}

type PartnerRow = {
  id: string;
  name: string;
  role: UserRole;
  storeName: string | null;
  avatarUrl: string | null;
  lastActiveAt: string | null;
};

type ThreadRow = {
  id: string;
  userAId: string;
  userBId: string;
  createdAt: string;
  updatedAt: string;
};

type MessageRow = ChatMessageView;

const MAX_MESSAGE_LENGTH = 2000;

function pair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

function touchLastActive(userId: string) {
  try {
    getDb().prepare("UPDATE users SET lastActiveAt = ? WHERE id = ?").run(nowIso(), userId);
  } catch {
    // kolom mungkin belum ada pada DB lama sebelum migrasi; abaikan.
  }
}

function getPartnerOrThrow(userId: string, otherId: string): PartnerRow {
  if (!otherId) throw new AppError("VALIDATION_ERROR", "Pilih pengguna yang ingin dihubungi.", 400);
  if (otherId === userId) throw new AppError("VALIDATION_ERROR", "Tidak dapat memulai percakapan dengan diri sendiri.", 400);
  const row = getDb()
    .prepare("SELECT id, name, role, storeName, avatarUrl, lastActiveAt FROM users WHERE id = ? AND status = 'active' AND deletedAt IS NULL")
    .get(otherId) as PartnerRow | undefined;
  if (!row) throw new AppError("NOT_FOUND", "Pengguna tidak ditemukan atau sudah tidak aktif.", 404);
  return row;
}

export function getChatPartner(userId: string, otherId: string): ChatPartner {
  return getPartnerOrThrow(userId, otherId);
}

function getOrCreateThread(userId: string, otherId: string): { thread: ThreadRow; partner: PartnerRow } {
  return transaction((db) => {
    const partner = getPartnerOrThrow(userId, otherId);
    const [a, b] = pair(userId, otherId);
    let thread = db
      .prepare("SELECT id, userAId, userBId, createdAt, updatedAt FROM chat_threads WHERE userAId = ? AND userBId = ?")
      .get(a, b) as ThreadRow | undefined;
    if (!thread) {
      const now = nowIso();
      const id = `thr_${randomUUID()}`;
      db.prepare("INSERT INTO chat_threads (id, userAId, userBId, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)").run(
        id, a, b, now, now,
      );
      thread = { id, userAId: a, userBId: b, createdAt: now, updatedAt: now };
    }
    return { thread, partner };
  });
}

function toPartner(row: PartnerRow): ChatPartner {
  return { id: row.id, name: row.name, role: row.role, storeName: row.storeName ?? null, avatarUrl: row.avatarUrl ?? null, lastActiveAt: row.lastActiveAt ?? null };
}

function mapMessage(row: any): ChatMessageView {
  return {
    id: row.id,
    threadId: row.threadId,
    senderId: row.senderId,
    kind: (row.kind as ChatMessageKind) || "text",
    body: row.body ?? "",
    fileUrl: row.fileUrl ?? null,
    fileName: row.fileName ?? null,
    fileMime: row.fileMime ?? null,
    fileSize: row.fileSize == null ? null : Number(row.fileSize),
    lat: row.lat == null ? null : Number(row.lat),
    lon: row.lon == null ? null : Number(row.lon),
    createdAt: row.createdAt,
    readAt: row.readAt ?? null,
    replyToId: row.replyToId ?? null,
    replyBody: row.replyBody ?? null,
    replySenderName: row.replySenderName ?? null,
  };
}

export function listChatThreads(userId: string): ChatThreadView[] {
  touchLastActive(userId);
  const rows = getDb()
    .prepare(
      `SELECT
         t.id AS id,
         t.updatedAt AS updatedAt,
         u.id AS otherId,
         u.name AS otherName,
         u.role AS otherRole,
         u.storeName AS otherStoreName,
         u.avatarUrl AS otherAvatarUrl,
         u.lastActiveAt AS otherLastActiveAt,
         lm.id AS lastId,
         lm.senderId AS lastSenderId,
         lm.kind AS lastKind,
         lm.body AS lastBody,
         lm.fileUrl AS lastFileUrl,
         lm.fileName AS lastFileName,
         lm.fileMime AS lastFileMime,
         lm.fileSize AS lastFileSize,
         lm.lat AS lastLat,
         lm.lon AS lastLon,
         lm.createdAt AS lastCreatedAt,
         lm.readAt AS lastReadAt,
         (SELECT COUNT(*) FROM chat_messages m
            WHERE m.threadId = t.id AND m.senderId <> ? AND m.readAt IS NULL) AS unreadCount,
         (SELECT COUNT(*) FROM chat_messages m WHERE m.threadId = t.id) AS messageCount
       FROM chat_threads t
       JOIN users u ON u.id = (CASE WHEN t.userAId = ? THEN t.userBId ELSE t.userAId END)
       LEFT JOIN chat_messages lm ON lm.id = (
         SELECT m2.id FROM chat_messages m2 WHERE m2.threadId = t.id ORDER BY m2.createdAt DESC, m2.rowid DESC LIMIT 1
       )
       WHERE (t.userAId = ? OR t.userBId = ?)
         AND u.status = 'active' AND u.deletedAt IS NULL
       ORDER BY COALESCE(lm.createdAt, t.updatedAt) DESC`,
    )
    .all(userId, userId, userId, userId) as Array<any>;

  return rows.map((row) => ({
    id: row.id,
    other: {
      id: row.otherId,
      name: row.otherName,
      role: row.otherRole,
      storeName: row.otherStoreName ?? null,
      avatarUrl: row.otherAvatarUrl ?? null,
      lastActiveAt: row.otherLastActiveAt ?? null,
    },
    lastMessage:
      row.lastId && row.lastSenderId && row.lastCreatedAt
        ? mapMessage({
            id: row.lastId,
            threadId: row.id,
            senderId: row.lastSenderId,
            kind: row.lastKind || "text",
            body: row.lastBody ?? "",
            fileUrl: row.lastFileUrl,
            fileName: row.lastFileName,
            fileMime: row.lastFileMime,
            fileSize: row.lastFileSize,
            lat: row.lastLat,
            lon: row.lastLon,
            createdAt: row.lastCreatedAt,
            readAt: row.lastReadAt ?? null,
          })
        : null,
    unreadCount: Number(row.unreadCount ?? 0),
    updatedAt: row.updatedAt,
  }));
}

export function getChatMessages(
  userId: string,
  otherId: string,
): { threadId: string | null; other: ChatPartner; messages: ChatMessageView[]; readCount: number } {
  touchLastActive(userId);
  const partner = getPartnerOrThrow(userId, otherId);
  return transaction((db) => {
    const thread = db
      .prepare("SELECT id, userAId, userBId, createdAt, updatedAt FROM chat_threads WHERE userAId = ? AND userBId = ?")
      .get(...pair(userId, otherId)) as ThreadRow | undefined;
    if (!thread) {
      return { threadId: null, other: toPartner(partner), messages: [], readCount: 0 };
    }
    const now = nowIso();
    const update = db
      .prepare("UPDATE chat_messages SET readAt = ? WHERE threadId = ? AND senderId <> ? AND readAt IS NULL")
      .run(now, thread.id, userId);
    const messages = db
      .prepare(
        "SELECT id, threadId, senderId, kind, body, fileUrl, fileName, fileMime, fileSize, lat, lon, createdAt, readAt, replyToId, replyBody, replySenderName FROM chat_messages WHERE threadId = ? ORDER BY createdAt ASC, rowid ASC",
      )
      .all(thread.id) as Array<any>;
    return {
      threadId: thread.id,
      other: toPartner(partner),
      messages: messages.map(mapMessage),
      readCount: Number(update.changes ?? 0),
    };
  });
}

export type SendChatInput = {
  body?: unknown;
  kind?: unknown;
  fileUrl?: unknown;
  fileName?: unknown;
  fileMime?: unknown;
  fileSize?: unknown;
  lat?: unknown;
  lon?: unknown;
  clientId?: unknown;
  replyToId?: unknown;
};

export function sendChatMessage(
  senderId: string,
  recipientId: string,
  input: SendChatInput | string,
  clientIdArg?: string,
): { message: ChatMessageView; threadId: string; recipientId: string; senderId: string; clientId?: string } {
  const payload: SendChatInput = typeof input === "string" ? { body: input, kind: "text", clientId: clientIdArg } : (input || {});
  const kindRaw = String(payload.kind ?? "text");
  const kind: ChatMessageKind = kindRaw === "image" || kindRaw === "file" || kindRaw === "location" ? kindRaw : "text";
  const body = String(payload.body ?? "").replace(/\r\n/g, "\n").trim();
  const fileUrl = payload.fileUrl ? String(payload.fileUrl).trim() : "";
  const fileName = payload.fileName ? String(payload.fileName).trim().slice(0, 120) : "";
  const fileMime = payload.fileMime ? String(payload.fileMime).trim().slice(0, 120) : "";
  const fileSize = payload.fileSize == null ? null : Number(payload.fileSize);
  const lat = payload.lat == null || payload.lat === "" ? null : Number(payload.lat);
  const lon = payload.lon == null || payload.lon === "" ? null : Number(payload.lon);
  const clientId = typeof payload.clientId === "string" ? payload.clientId : clientIdArg;
  const replyToId = typeof payload.replyToId === "string" ? payload.replyToId.trim() : "";

  if (kind === "text") {
    if (!body) throw new AppError("VALIDATION_ERROR", "Pesan tidak boleh kosong.", 400);
  }
  if (kind === "image" || kind === "file") {
    if (!fileUrl) throw new AppError("VALIDATION_ERROR", "File belum siap dikirim.", 400);
    if (!(fileUrl.startsWith("/") || fileUrl.startsWith("https://"))) throw new AppError("VALIDATION_ERROR", "URL file tidak valid.", 400);
  }
  if (kind === "location") {
    if (lat == null || lon == null || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      throw new AppError("VALIDATION_ERROR", "Lokasi tidak valid.", 400);
    }
  }
  if (body.length > MAX_MESSAGE_LENGTH) {
    throw new AppError("VALIDATION_ERROR", `Pesan terlalu panjang (maksimal ${MAX_MESSAGE_LENGTH} karakter).`, 400);
  }

  touchLastActive(senderId);
  const { thread } = getOrCreateThread(senderId, recipientId);
  const now = nowIso();
  const reply = replyToId
    ? (getDb()
        .prepare(
          `SELECT m.id, m.body, m.kind, m.fileName, u.name AS senderName
           FROM chat_messages m JOIN users u ON u.id = m.senderId
           WHERE m.id = ? AND m.threadId = ? LIMIT 1`,
        )
        .get(replyToId, thread.id) as { id: string; body: string; kind: string; fileName: string | null; senderName: string } | undefined)
    : undefined;
  const replyBody = reply
    ? (reply.body || (reply.kind === "image" ? "Foto" : reply.kind === "file" ? (reply.fileName || "File") : reply.kind === "location" ? "Lokasi" : "")).slice(0, 160)
    : null;
  const message: ChatMessageView = {
    id: `msg_${randomUUID()}`,
    threadId: thread.id,
    senderId,
    kind,
    body,
    fileUrl: fileUrl || null,
    fileName: fileName || null,
    fileMime: fileMime || null,
    fileSize: fileSize != null && Number.isFinite(fileSize) ? fileSize : null,
    lat,
    lon,
    createdAt: now,
    readAt: null,
    replyToId: reply?.id ?? null,
    replyBody,
    replySenderName: reply?.senderName ?? null,
  };
  transaction((db) => {
    db.prepare(
      "INSERT INTO chat_messages (id, threadId, senderId, kind, body, fileUrl, fileName, fileMime, fileSize, lat, lon, createdAt, readAt, replyToId, replyBody, replySenderName) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)",
    ).run(
      message.id,
      message.threadId,
      message.senderId,
      message.kind,
      message.body,
      message.fileUrl,
      message.fileName,
      message.fileMime,
      message.fileSize,
      message.lat,
      message.lon,
      message.createdAt,
      message.replyToId,
      message.replyBody,
      message.replySenderName,
    );
    db.prepare("UPDATE chat_threads SET updatedAt = ? WHERE id = ?").run(now, thread.id);
  });
  const safeClientId = typeof clientId === "string" && clientId.length <= 80 ? clientId : undefined;
  return { message, threadId: thread.id, recipientId, senderId, clientId: safeClientId };
}

export function markChatRead(userId: string, otherId: string): { threadId: string | null; otherId: string; changed: number } {
  getPartnerOrThrow(userId, otherId);
  return transaction((db) => {
    const thread = db
      .prepare("SELECT id, userAId, userBId, createdAt, updatedAt FROM chat_threads WHERE userAId = ? AND userBId = ?")
      .get(...pair(userId, otherId)) as ThreadRow | undefined;
    if (!thread) return { threadId: null, otherId, changed: 0 };
    const result = db
      .prepare("UPDATE chat_messages SET readAt = ? WHERE threadId = ? AND senderId <> ? AND readAt IS NULL")
      .run(nowIso(), thread.id, userId);
    return { threadId: thread.id, otherId, changed: Number(result.changes ?? 0) };
  });
}

export function countUnreadChats(userId: string): number {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS c FROM chat_messages m
       JOIN chat_threads t ON t.id = m.threadId
       WHERE (t.userAId = ? OR t.userBId = ?) AND m.senderId <> ? AND m.readAt IS NULL`,
    )
    .get(userId, userId, userId) as { c: number };
  return Number(row?.c ?? 0);
}
