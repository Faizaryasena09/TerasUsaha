#!/usr/bin/env node
/**
 * Menghapus database lokal TerasUsaha agar dibuat ulang dari nol saat server dijalankan.
 *
 * Pemakaian:
 *   npm run db:reset              -> hapus data/terasusaha.db (+ -wal, -shm, -journal)
 *   npm run db:reset -- --uploads -> hapus juga folder data/uploads (file unggahan lokal)
 *
 * Catatan:
 * - Menghormati variabel lingkungan DATABASE_PATH bila diset (mis. database lain).
 * - Script Node biasa tidak membaca .env.local otomatis. Bila DATABASE_PATH Anda atur
 *   di .env.local, ekspor variabel tersebut di shell sebelum menjalankan script ini.
 * - Setelah reset, jalankan ulang `npm run dev`/`npm start`. Bila SEED_DEMO bukan "false",
 *   data demo akan dibuat otomatis pada koneksi database berikutnya.
 */
import fs from "node:fs";
import path from "node:path";

const args = new Set(process.argv.slice(2));
const removeUploads = args.has("--uploads") || args.has("--all");
const root = process.cwd();
const dbPath = process.env.DATABASE_PATH?.trim() || path.join(root, "data", "terasusaha.db");

if (dbPath === ":memory:") {
  console.log("DATABASE_PATH=:memory: — tidak ada file database yang perlu dihapus.");
  process.exit(0);
}

const removed = [];
for (const suffix of ["", "-wal", "-shm", "-journal"]) {
  const target = `${dbPath}${suffix}`;
  if (fs.existsSync(target)) {
    fs.rmSync(target, { force: true });
    removed.push(target);
  }
}

if (removeUploads) {
  const uploadsDir = path.join(root, "data", "uploads");
  if (fs.existsSync(uploadsDir)) {
    fs.rmSync(uploadsDir, { recursive: true, force: true });
    removed.push(uploadsDir);
  }
}

if (removed.length === 0) {
  console.log(`Tidak ada file database di ${dbPath}. Tidak ada yang dihapus.`);
} else {
  console.log("Berhasil menghapus:");
  for (const item of removed) console.log(`  - ${item}`);
}

console.log("");
console.log("Langkah berikutnya:");
console.log("  1. Mulai ulang server (npm run dev / npm start).");
console.log("  2. Database & data demo akan dibuat ulang otomatis bila SEED_DEMO bukan \"false\".");
if (!removeUploads) {
  console.log("  (File unggahan lokal di data/uploads tidak dihapus. Jalankan dengan --uploads untuk menghapusnya.)");
}
