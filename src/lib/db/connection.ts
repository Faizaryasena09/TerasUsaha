import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seedDemo } from "./seed";

type TxDatabase = DatabaseSync & { __inTx?: boolean };

declare global {
   
  var __terasDb: DatabaseSync | undefined;
   
  var __terasDbPath: string | undefined;
}

export function getDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (configured) return configured;
  return path.join(process.cwd(), "data", "terasusaha.db");
}

function readSchema(): string {
  const candidates = [
    path.join(process.cwd(), "src", "lib", "db", "schema.sql"),
    path.join(__dirname, "schema.sql"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return fs.readFileSync(/*turbopackIgnore: true*/ candidate, "utf8");
  }
  throw new Error(`schema.sql tidak ditemukan (dicari di: ${candidates.join(", ")})`);
}

/**
 * Koneksi database tunggal (singleton) untuk seluruh proses server.
 * - Membuat folder & file database bila belum ada.
 * - Menjalankan skema (idempotent).
 * - Mengisi data demo bila database masih kosong dan SEED_DEMO bukan "false".
 */
type RowLike = object;

/** node:sqlite mengembalikan baris dengan prototype null; ubah menjadi objek biasa. */
function toPlainRow<T>(row: T): T {
  return row !== null && typeof row === "object" ? ({ ...(row as RowLike) } as T) : row;
}

/**
 * Next.js menolak objek ber-prototype null yang dikirim dari Server Component ke
 * Client Component. Karena itu setiap statement dari `prepare()` dibungkus agar
 * `get()` / `all()` selalu mengembalikan objek biasa (plain object).
 */
function runMigrations(db: DatabaseSync): void {
  const safe = (sql: string) => {
    try {
      db.exec(sql);
    } catch {
      // Kolom/indeks sudah ada atau migrasi tidak relevan.
    }
  };
  safe("ALTER TABLE products ADD COLUMN keywords TEXT NOT NULL DEFAULT ''");
  safe("ALTER TABLE users ADD COLUMN storeSlug TEXT");
  safe("ALTER TABLE users ADD COLUMN storeSlugUpdatedAt TEXT");
  safe("ALTER TABLE chat_messages ADD COLUMN kind TEXT NOT NULL DEFAULT 'text'");
  safe("ALTER TABLE chat_messages ADD COLUMN fileUrl TEXT");
  safe("ALTER TABLE chat_messages ADD COLUMN fileName TEXT");
  safe("ALTER TABLE chat_messages ADD COLUMN fileMime TEXT");
  safe("ALTER TABLE chat_messages ADD COLUMN fileSize INTEGER");
  safe("ALTER TABLE chat_messages ADD COLUMN lat REAL");
  safe("ALTER TABLE chat_messages ADD COLUMN lon REAL");
  safe("ALTER TABLE chat_messages ADD COLUMN replyToId TEXT");
  safe("ALTER TABLE chat_messages ADD COLUMN replyBody TEXT");
  safe("ALTER TABLE chat_messages ADD COLUMN replySenderName TEXT");
  safe("ALTER TABLE users ADD COLUMN lastActiveAt TEXT");
  safe("ALTER TABLE users ADD COLUMN memberCode TEXT");
  safe("ALTER TABLE users ADD COLUMN inviteCode TEXT");
  safe(
    "CREATE TABLE IF NOT EXISTS game_saves (userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, slot INTEGER NOT NULL, data TEXT NOT NULL, updatedAt TEXT NOT NULL, PRIMARY KEY (userId, slot))",
  );
  safe("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_member_code ON users(memberCode) WHERE memberCode IS NOT NULL");
  safe("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_invite_code ON users(inviteCode) WHERE inviteCode IS NOT NULL");
}

function withPlainRows(db: DatabaseSync): DatabaseSync {
  const originalPrepare = db.prepare.bind(db);
  db.prepare = ((...args: Parameters<DatabaseSync["prepare"]>) => {
    const statement = originalPrepare(...args);
    const originalGet = statement.get.bind(statement);
    const originalAll = statement.all.bind(statement);
    statement.get = ((...getArgs: Parameters<typeof statement.get>) =>
      toPlainRow(originalGet(...getArgs))) as typeof statement.get;
    statement.all = ((...allArgs: Parameters<typeof statement.all>) =>
      originalAll(...allArgs).map((row) => toPlainRow(row))) as typeof statement.all;
    return statement;
  }) as DatabaseSync["prepare"];
  return db;
}

export function getDb(): DatabaseSync {
  const dbPath = getDbPath();
  if (globalThis.__terasDb && globalThis.__terasDbPath === dbPath) {
    return globalThis.__terasDb;
  }

  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = withPlainRows(new DatabaseSync(dbPath));
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  if (dbPath !== ":memory:") {
    try {
      db.exec("PRAGMA journal_mode = WAL;");
    } catch {
      // Sebagian filesystem tidak mendukung WAL; abaikan.
    }
  }
  db.exec(readSchema());
  runMigrations(db);

  const empty = (db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c === 0;
  if (empty && process.env.SEED_DEMO !== "false") {
    seedDemo(db);
  }

  globalThis.__terasDb = db;
  globalThis.__terasDbPath = dbPath;
  return db;
}

/**
 * Menjalankan fn dalam satu transaksi SQLite (BEGIN IMMEDIATE).
 * Pemanggilan bersarang akan bergabung ke transaksi terluar sehingga
 * operasi multi-tabel tetap atomik.
 */
export function transaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb() as TxDatabase;
  if (db.__inTx) return fn(db);

  db.exec("BEGIN IMMEDIATE");
  db.__inTx = true;
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // transaksi mungkin sudah dibatalkan oleh SQLite
    }
    throw error;
  } finally {
    db.__inTx = false;
  }
}

/** Hanya untuk pengujian: tutup koneksi & hapus singleton. */
export function closeDbForTests(): void {
  if (globalThis.__terasDb) {
    try {
      globalThis.__terasDb.close();
    } catch {
      // abaikan
    }
  }
  globalThis.__terasDb = undefined;
  globalThis.__terasDbPath = undefined;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function addMinutesIso(base: Date | string | number, minutes: number): string {
  const time = base instanceof Date ? base.getTime() : new Date(base).getTime();
  return new Date(time + minutes * 60_000).toISOString();
}

export function addDaysIso(base: Date | string | number, days: number): string {
  const time = base instanceof Date ? base.getTime() : new Date(base).getTime();
  return new Date(time + days * 86_400_000).toISOString();
}
