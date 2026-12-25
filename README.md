# TerasUsaha — Digital UMKM Ecosystem & Intelligent Commerce Platform

> **Tumbuh Bersama, Mulai dari Teras.**
> Setiap usaha punya cerita. Setiap usaha punya tempat untuk tumbuh.

TerasUsaha adalah platform marketplace + manajemen usaha UMKM + dompet digital & loyalitas + AI Koki + panel admin. Proyek ini adalah pembangunan ulang total dari aplikasi lama **LarisinYuk** (file tunggal `index.html` di root repo, dipertahankan hanya sebagai referensi historis dan tidak dipakai aplikasi).

---

## Daftar Isi

- [Fitur Utama](#fitur-utama)
- [Teknologi](#teknologi)
- [Mulai Cepat](#mulai-cepat)
- [Menjalankan dengan Docker](#menjalankan-dengan-docker)
- [Konfigurasi Environment](#konfigurasi-environment)
- [Status Integrasi Eksternal](#status-integrasi-eksternal)
- [Akun Demo](#akun-demo)
- [Aturan Bisnis Hasil Audit](#aturan-bisnis-hasil-audit)
- [Alur Status Pesanan & Top Up](#alur-status-pesanan--top-up)
- [Arsitektur & Struktur Folder](#arsitektur--struktur-folder)
- [Keamanan & Perbaikan dari LarisinYuk](#keamanan--perbaikan-dari-larisinyuk)
- [Pengujian](#pengujian)
- [Skrip & Migrasi Data Lama](#skrip--migrasi-data-lama)
- [Keterbatasan yang Diketahui](#keterbatasan-yang-diketahui)
- [Catatan Deploy Produksi](#catatan-deploy-produksi)

---

## Fitur Utama

### Publik & Pelanggan
- **Beranda** dengan banner promosi aktif (slots), kategori, produk unggulan dari mitra Plus/Go aktif, dan direktori toko.
- **Jelajahi produk** (`/explore`): pencarian, filter kategori, rentang harga, ketersediaan, hanya promo, urutan (terbaru, termurah, termahal, terpopuler, terdekat dari lokasi GPS), paginasi, sinkron dengan URL.
- **Detail produk** (`/products/[id]`): qty, tambah ke keranjang, "Beli Sekarang", produk terkait.
- **Direktori toko** (`/stores`) & **halaman toko** (`/stores/[id]`): peta OpenStreetMap, jam operasional, status buka/tutup, produk, tombol **Chat Penjual** (chat internal) & telepon/rute.
- **Chat internal** (`/chat`): percakapan 1-on-1 antara pembeli, mitra, dan admin di dalam web (tanpa WhatsApp), real-time lewat WebSocket di **port yang sama** (`/api/chat/ws`), tersimpan di SQLite, status terkirim/dibaca, dan fallback REST saat koneksi menyambung ulang. Bisa dimulai dari halaman toko, detail pesanan, daftar pesanan mitra, atau daftar mitra admin.
- **Keranjang** multi-toko (tamu & pengguna login, persists di `localStorage` + sinkron ke server untuk pengguna login), batas 99 item/produk.
- **Checkout** (`/checkout`): satu pesanan per toko, tukar poin (300 poin = Rp1.000 diskon), bayar **Saldo TerasUsaha** (atomik) atau **Transfer/QRIS manual** + unggah bukti (opsional saat checkout, dapat menyusul), catatan, alamat.
- **Pesanan saya** (`/customer/orders`, `/customer/orders/[id]`): status, rincian, unggah/ganti bukti transfer, batalkan pesanan belum terverifikasi/berbukti.
- **Dompet** (`/customer/wallet`): saldo, top up (Rp10.000–Rp10.000.000), info pembayaran admin (QRIS/DANA/GoPay/bank), unggah bukti, riwayat transaksi.
- **Poin & Reward** (`/customer/rewards`): riwayat poin, aturan perolehan & penukaran, paket Plus/Go (khusus mitra).
- **Profil** (`/customer/profile`): data diri, alamat, ubah password, informasi akun. Penghapusan akun (soft delete + anonimisasi) dilakukan admin dari `/admin/users`.
- **AI Koki** (tombol di header situs): rekomendasi menu & ide resep berbasis Gemini dengan kuota harian per paket; nama model tidak ditampilkan di UI (konfigurasi hanya di server) dan otomatis mencoba model cadangan bila model utama tidak tersedia untuk kunci tersebut.
- **Auth**: email + password, "Lupa password" (permintaan ditangani admin), Google OAuth (bila dikonfigurasi), onboarding nomor WhatsApp & alamat.
- **Lupa password** (`/forgot-password`): mengirim permintaan reset ke admin (belum ada layanan email; lihat [Status Integrasi](#status-integrasi-eksternal)).

### Mitra
- **Dasbor mitra** (`/mitra`): ringkasan omzet, pesanan masuk, stok menipis, status toko, paket langganan, status pesanan.
- **Produk** (`/mitra/products`): CRUD produk (harga, stok, kategori, deskripsi, foto terkompresi), nonaktifkan/hapus lunak, stok. Input harga rupiah otomatis berformat titik ribuan (mis. `15.000`) sementara nilai yang dikirim tetap angka murni.
- **Pesanan** (`/mitra/orders`): verifikasi bukti transfer → proses → siap → selesai; tolak dengan alasan wajib (stok & saldo/poin otomatis dikembalikan).
- **Toko** (`/mitra/store`): nama, deskripsi, foto/cover toko, alamat, peta (pilih lokasi / tempel link Google Maps), jam buka-tutup (informasional), **buka/tutup toko manual**, info pembayaran.
- **Promosi** (`/mitra/promotions`): promosikan produk ke banner utama sesuai slot paket, tukar poin untuk slot bonus (250 poin banner, 200 poin produk unggulan Plus/Go).
- **Analitik** (`/mitra/analytics`): omzet, jumlah pesanan, produk terlaris, biaya admin (informasional), ekspor CSV.
- **Langganan** (`/mitra/membership`): beli/perpanjang Plus & Go, upgrade Plus → Go, riwayat langganan.
- **Pengaturan** (`/mitra/settings`): data pemilik, ubah password, informasi akun (paket, saldo, poin), pemakaian kuota AI Koki hari ini. Info pembayaran toko diatur di `/mitra/store`.

### Admin
- **Ringkasan** (`/admin`): KPI dari data nyata (tanpa statistik palsu), pesanan terbaru, distribusi status, antrean verifikasi.
- **Pengguna** (`/admin/users`): cari/filter peran & status, tangani permintaan reset password, setel password, ubah peran/status, hapus lunak.
- **Mitra** (`/admin/mitra`): daftar mitra, paket aktif, status, detail.
- **Produk** (`/admin/products`): semua produk lintas mitra, filter, nonaktifkan, cabut promosi.
- **Pesanan** (`/admin/orders`): semua pesanan, filter status/toko, transisi status (verifikasi, proses, siap, selesai, tolak, batalkan), ekspor CSV aman.
- **Transaksi** (`/admin/transactions`): antrean top up (setujui/tolak beralasan), riwayat saldo, poin, langganan.
- **Promosi** (`/admin/promotions`): kelola banner (slot, jadwal, aktif/nonaktif), cabut promosi produk.
- **Kategori** (`/admin/categories`): CRUD kategori.
- **Pengaturan sistem** (`/admin/settings`): status integrasi, jalankan maintenance, status cron, ekspor pesanan.

### Desain & Kredit Pembuat
- Mengikuti prinsip **anti-slop**: tipografi kuat (Plus Jakarta Sans untuk judul, Inter untuk isi), palet hijau hutan dengan aksen amber yang hemat, garis tipis, radius terkendali, ruang kosong lega, tanpa gradasi dekoratif, glow, atau blur berlebihan. Semua data yang tampil berasal dari database nyata.
- Watermark kredit ditampilkan halus dan menyatu (tidak menutupi konten) di footer situs, sidebar dasbor mitra/admin, dan panel halaman autentikasi dengan teks persis: **"Web ini dibuat oleh Faiz Resta Aryasena dan Girindhra Luhpari Absullah"**.

---

## Teknologi

| Lapisan | Pilihan |
|---|---|
| Framework | Next.js 16.5 (App Router, Turbopack) + React 19 |
| Bahasa | TypeScript strict |
| Styling | Tailwind CSS v4 + token desain kustom |
| Komponen | Radix UI + komponen bergaya shadcn/ui, `lucide-react`, `motion`, `sonner` |
| State & data | Zustand (keranjang), TanStack Query (katalog) |
| Form & validasi | React Hook Form + Zod (di sisi server action juga) |
| Database | SQLite lokal via `node:sqlite` (bawaan Node 22), WAL, transaksi `BEGIN IMMEDIATE` |
| Server & realtime | `server.mjs` kustom: Next.js + `ws` WebSocket chat (`/api/chat/ws`) pada **satu port** yang sama (tanpa port tambahan) |
| Auth | Sesi sendiri (tabel `sessions`, cookie `httpOnly` `teras_session`, 30 hari), hash `scrypt` |
| Upload | Kompresi gambar di klien (canvas) → `/api/upload` → disk lokal (`data/uploads`) atau Supabase Storage (opsional) |
| AI | Google Gemini REST **hanya server-side** |
| Peta | Leaflet + OpenStreetMap tiles, pencarian Nominatim |
| Pengujian | Vitest (unit + integrasi), Playwright (e2e) |

> **Prasyarat:** Node.js **22.20+** (memakai `node:sqlite`; modul masih eksperimental dan mengeluarkan `ExperimentalWarning` di stderr — normal) dan npm.

---

## Mulai Cepat

```bash
# 1. Pasang dependensi
npm install

# 2. Siapkan environment
#    Salin .env.example menjadi .env.local lalu isi nilainya.
#    (Di repo ini .env.local sudah dibuat dari konfigurasi LarisinYuk — lihat catatannya di bawah.)

# 3. Jalankan server pengembangan
npm run dev
# buka http://localhost:3000
```

Saat pertama kali dijalankan, database `data/terasusaha.db` dibuat otomatis, skema dijalankan (termasuk tabel `chat_threads` & `chat_messages`), dan **data demo** diisi (kecuali `SEED_DEMO=false`). Tidak perlu langkah migrasi terpisah.

`npm run dev` dan `npm run start` menjalankan `node server.mjs` (Next.js + WebSocket chat di port `PORT`, default `3000`). Tidak ada port tambahan: browser terhubung ke `ws(s)://<host>/api/chat/ws` pada origin yang sama, sehingga aman di belakang tunnel/reverse proxy HTTPS. Permintaan upgrade non-chat (termasuk HMR Next.js saat dev) diteruskan ke Next.

Perintah lain:

| Perintah | Kegunaan |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run start` | Menjalankan hasil build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest: unit + integrasi (in-memory DB) |
| `npm run test:watch` | Vitest mode watch |
| `npm run test:e2e` | Playwright e2e (butuh server berjalan di :3000) |
| `npm run db:reset` | Hapus file database (opsi `-- --uploads`, `-- --all`) |
| `npm run import:legacy -- <path>` | Impor data export LarisinYuk |
| `npm run format` | Prettier |

### Menjalankan uji end-to-end

```bash
# sekali saja: unduh browser Chromium untuk Playwright
npx playwright install chromium

# pastikan aplikasi berjalan (npm run dev di terminal lain), lalu:
npm run test:e2e
```

`playwright.config.ts` otomatis memakai ulang server di `http://localhost:3000` bila sudah berjalan, atau menjalankan `npm run dev` sendiri. Arahkan ke server lain dengan `PLAYWRIGHT_BASE_URL`.

---

## Menjalankan dengan Docker

Tersedia `Dockerfile` (multi-stage, Node 22 slim), `docker-entrypoint.sh`, dan `docker-compose.yml`. Aplikasi berjalan sebagai pengguna non-root `nextjs` (UID/GID **1001**); entrypoint hanya memakai root sebentar untuk menyesuaikan izin folder data lalu turun ke `nextjs` lewat `gosu`.

```bash
# build + jalankan di http://localhost:3000
docker compose up -d --build

# lihat log / status healthcheck
docker compose logs -f terasusaha
docker compose ps
```

Atau tanpa Compose (tetap dengan bind mount folder `./data`):

```bash
mkdir -p ./data
docker build -t terasusaha:latest \
  --build-arg NEXT_PUBLIC_APP_URL=https://terasusaha.sensrvr.my.id .
docker run -d --name terasusaha -p 3000:3000 \
  --env-file .env.local -e DATABASE_PATH=/app/data/terasusaha.db \
  -v "$(pwd)/data:/app/data" terasusaha:latest
```

### Folder data (bind mount) & izin

- **`./data` di host di-bind-mount ke `/app/data`** (bukan volume anonim), sehingga database dan upload bisa langsung dilihat, di-backup, dan tidak hilang saat container di-`rm` atau image di-rebuild:
  - `./data/terasusaha.db` (+ `-wal`, `-shm`) → database SQLite (`DATABASE_PATH=/app/data/terasusaha.db`)
  - `./data/uploads/` → file unggahan (foto produk, bukti transfer), relatif terhadap working directory `/app`
- **Izin disesuaikan otomatis saat start.** Entrypoint (`docker-entrypoint.sh`) berjalan sebagai root, menjalankan `mkdir -p /app/data/uploads` lalu `chown -R nextjs:nodejs /app/data` (UID/GID 1001), kemudian menjalankan aplikasi sebagai `nextjs` via `gosu`. Jadi `./data` boleh dibuat oleh user mana pun di host (termasuk `root` atau UID 1000) dan tetap bisa ditulis aplikasi.
- Jika Anda ingin menyesuaikan izin manual di host (mis. host non-root tanpa rootless Docker), jalankan `sudo chown -R 1001:1001 ./data` (atau `chmod -R g+rwX` dengan GID yang sesuai); ini opsional karena entrypoint sudah melakukannya.
- Container bisa dijalankan dengan `--user 1001:1001` untuk melewati langkah root — entrypoint mendeteksi bukan root lalu langsung menjalankan aplikasi; pastikan `./data` sudah dimiliki UID 1001.
- Override lokasi data di dalam container dengan `DATA_DIR` (default `/app/data`) bila memakai mount lain.

Hal penting lainnya:

- **Rahasia tidak ikut ter-bake.** `.env.local` dan `client_secret_*.json` dikecualikan lewat `.dockerignore`; Compose menyuntikkan `.env.local` saat runtime lewat `env_file` (opsional — bila tidak ada, isi variabel lingkungan lewat `environment`).
- **`NEXT_PUBLIC_APP_URL` adalah build arg.** Nilai `NEXT_PUBLIC_*` di-inline ke bundle klien saat `next build`. Compose memakai default `https://terasusaha.sensrvr.my.id` (domain yang terdaftar di Google Cloud Console); override lewat `NEXT_PUBLIC_APP_URL=... docker compose build` atau `--build-arg`.
- **Build tidak menyentuh database asli.** Tahap build memakai `DATABASE_PATH=/tmp/...` dan `SEED_DEMO=false`; database runtime baru dibuat di `./data` saat container pertama kali start.
- **Produksi:** isi `SEED_DEMO=false` dan `SESSION_SECRET` acak di `.env.local` (atau environment container). Aktifkan `reverse proxy` HTTPS di depan port 3000.
- Skrip tersedia di dalam container, misalnya:
  ```bash
  docker compose exec -u nextjs terasusaha node scripts/import-legacy.mjs /app/data-export
  docker compose exec -u nextjs terasusaha node scripts/reset-db.mjs
  ```
  Salin folder export ke container terlebih dahulu (mis. `docker cp ./data-export terasusaha:/app/data-export`), dan lakukan impor saat database masih kosong. Jalankan sebagai `nextjs` agar file yang dibuat di `./data` tetap milik UID 1001.
- Healthcheck container memanggil `GET /api/health`.
- **WebSocket chat memakai port 3000 yang sama** (`CMD ["node", "server.mjs"]`), jadi tidak perlu menambah `ports` atau port tunnel baru. Reverse proxy (Traefik/Coolify/Nginx) cukup meneruskan header `Upgrade`/`Connection` pada port tersebut seperti biasa. Skema tabel chat dibuat otomatis saat start berikutnya.

> Catatan: SQLite + bind mount tunggal cocok untuk satu container. Jangan menjalankan beberapa replika container terhadap `./data` yang sama.

---

## Konfigurasi Environment

Semua variabel ada di `.env.example`. Salin ke `.env.local` (sudah di-`.gitignore`). **Jangan pernah commit `.env.local`.**

| Variabel | Wajib | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | disarankan | URL publik aplikasi (callback OAuth & metadata). Default `http://localhost:3000` |
| `SESSION_SECRET` | produksi | Rahasia penandatanganan/derivasi cookie sesi. Ganti dengan string acak ≥ 32 karakter di produksi |
| `DATABASE_PATH` | tidak | Lokasi file SQLite. Kosong = `./data/terasusaha.db` |
| `SEED_DEMO` | tidak | `"false"` untuk menonaktifkan data demo saat DB kosong |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | opsional | Google Sign-In (diisi dari file JSON client secret Google Cloud Console; file `client_secret_*.json` tidak boleh di-commit) |
| `GOOGLE_REDIRECT_URI` | opsional | Override `redirect_uri` yang dikirim ke Google. Harus **sama persis** dengan "Authorized redirect URI" di Cloud Console. Default: `${NEXT_PUBLIC_APP_URL}/api/auth/google/callback`. Bila URI terdaftar berupa origin tanpa path (mis. `https://domain-anda`), isi nilai itu — halaman utama meneruskan `?code=...&state=...` ke `/api/auth/google/callback` secara internal |
| `GEMINI_API_KEY` | opsional | Kunci Gemini **hanya server-side** (tidak pernah dikirim ke browser) |
| `GEMINI_MODEL` | opsional | Default `gemini-flash-latest` (bila kosong). Bila model tidak tersedia untuk kunci terkait, server otomatis mencoba `gemini-flash-latest` lalu `gemini-2.5-flash`. Nama model tidak ditampilkan di UI |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | opsional | Bila URL **dan** service role key terisi, upload disimpan ke Supabase Storage; jika tidak, ke `data/uploads` dan disajikan lewat `/api/files/...` |
| `CRON_SECRET` | opsional | Rahasia untuk `GET`/`POST /api/cron/maintenance` (header `x-cron-secret: <secret>` atau `Authorization: Bearer <secret>`). Bila kosong, endpoint mengembalikan `503 CRON_NOT_CONFIGURED`; tanpa secret yang cocok `401`. Tidak ada bypass sesi admin |
| `FIREBASE_*` (komentar) | tidak | Tidak dipakai aplikasi utama; hanya referensi untuk integrasi berikutnya |

### Catatan tentang `.env.local` di repo ini

`.env.local` dibuat mengikuti nilai yang ditemukan di `index.html` lama, dengan penyesuaian keamanan:

- `NEXT_PUBLIC_APP_URL=https://terasusaha.sensrvr.my.id` (disamakan dengan domain yang dipakai di browser & terdaftar di Google Cloud Console).
- `SESSION_SECRET` dan `CRON_SECRET` dibuat acak (acak ulang untuk produksi).
- `DATABASE_PATH=` (kosong → `data/terasusaha.db`) dan `SEED_DEMO=true`.
- `GEMINI_API_KEY` memakai **kunci baru hasil rotasi** (kunci lama yang tertanam di `index.html` publik sudah tidak dipakai) dengan `GEMINI_MODEL=gemini-3-flash-preview`. Kunci hanya ada di environment server. Bila kunci tidak valid, endpoint AI mengembalikan error dan kuota harian tidak ikut terpotong. **Penting:** nilai `GEMINI_API_KEY` (dan opsional `GEMINI_MODEL`) yang sama juga harus diisi di environment panel deploy (Coolify), lalu aplikasi di-redeploy. Nama model tidak pernah dikirim ke klien; status UI hanya menampilkan "Aktif".
- **Input rupiah berformat titik** (komponen `RupiahInput`): harga produk, budget AI Koki, filter rentang harga di Jelajahi, dan nominal top up dompet menampilkan pemisah ribuan otomatis (`15000` → `15.000`) sementara state/aksi tetap menerima digit mentah.
- `SUPABASE_URL` dan `SUPABASE_STORAGE_BUCKET=larisinyuk-storage` diisi dari `index.html`; **`SUPABASE_SERVICE_ROLE_KEY` kosong** karena kunci itu tidak ada di file lama (hanya publishable/anon key). Tanpa service role key, upload tetap memakai disk lokal.
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` diambil dari `client_secret_793014710992-...apps.googleusercontent.com.json` (project `majestic-layout-434406-q4`). Client tersebut terdaftar dengan **Authorized JavaScript origin** dan **Authorized redirect URI** `https://terasusaha.sensrvr.my.id` (tanpa path), sehingga `GOOGLE_REDIRECT_URI=https://terasusaha.sensrvr.my.id`. Alur: Google kembali ke `https://terasusaha.sensrvr.my.id/?code=...&state=...` → halaman utama (`src/app/page.tsx`) meneruskan ke `/api/auth/google/callback` → token ditukar dengan `redirect_uri` yang sama → sesi dibuat → diarahkan ke halaman tujuan. Bila Anda menambahkan `https://terasusaha.sensrvr.my.id/api/auth/google/callback` di Cloud Console, kosongkan `GOOGLE_REDIRECT_URI` agar memakai default.
  - **Login Google dari `http://localhost:3000`**: tambahkan dulu `http://localhost:3000/api/auth/google/callback` (dan origin `http://localhost:3000`) di Google Cloud Console → Credentials → OAuth client → Authorized redirect URIs, lalu untuk pengembangan lokal set `NEXT_PUBLIC_APP_URL=http://localhost:3000` dan kosongkan `GOOGLE_REDIRECT_URI`. Tanpa langkah console itu Google akan menolak dengan `redirect_uri_mismatch`.
  - File JSON client secret dan `.env.local` sudah dikecualikan di `.gitignore` dan `.dockerignore` — **jangan pernah di-commit atau dibagikan**; pertimbangkan rotasi secret bila pernah terekspos.
- Firebase web config dan publishable key lama hanya disimpan sebagai komentar, tidak dipakai.
- Layanan email tidak dikonfigurasi, sehingga reset password ditangani admin.

> `.env.local` hanya dibaca setelah server (`npm run dev` / `npm run build` / `npm run start`) dijalankan ulang. Skrip Node biasa (`scripts/*.mjs`) **tidak** memuat `.env.local` otomatis — ekspor `DATABASE_PATH` di shell bila perlu.

---

## Status Integrasi Eksternal

Aplikasi ini jujur tentang apa yang aktif. Fitur yang belum dikonfigurasi tidak berpura-pura berjalan.

| Integrasi | Status di lingkungan ini | Perilaku saat tidak dikonfigurasi |
|---|---|---|
| Database SQLite lokal | **Aktif** | — |
| Penyimpanan upload disk lokal | **Aktif** (`data/uploads`, `/api/files/...`) | — |
| Gemini AI Koki | **Dikonfigurasi** lewat `GEMINI_API_KEY` (kunci baru) + `GEMINI_MODEL=gemini-3-flash-preview`; model otomatis fallback bila tidak tersedia | `503 AI_NOT_CONFIGURED`; kuota tidak terpotong bila panggilan gagal |
| Google Sign-In | **Dikonfigurasi** (client `majestic-layout-434406-q4`, redirect URI = `https://terasusaha.sensrvr.my.id`) | Tombol Google dinonaktifkan + keterangan; login email/password tetap jalan |
| Supabase Storage | **Belum dikonfigurasi** (service role key kosong) | Otomatis jatuh ke penyimpanan disk lokal |
| Email (reset password, notifikasi) | **Belum dikonfigurasi** | Permintaan reset password masuk antrean admin di `/admin/users` |
| OpenStreetMap / Nominatim | Aktif bila ada akses internet (tanpa kunci) | Peta/pencarian alamat menampilkan pesan gagal yang jelas |
| Firebase | Tidak dipakai | Hanya sebagai referensi data lama |

Status terkini selalu dapat dilihat di **`/admin/settings`** dan **`/api/health`**.

---

## Akun Demo

Dibuat oleh seed saat database masih kosong dan `SEED_DEMO` bukan `"false"`. **Jangan dipakai di produksi.**

| Peran | Email | Password | Keterangan |
|---|---|---|---|
| Pelanggan | `pembeli@terasusaha.id` | `Pembeli#2026` | Budi Santoso — saldo Rp59.000, 425 poin, beberapa pesanan |
| Pelanggan | `pembeli2@terasusaha.id` | `Pembeli#2026` | Siti Aminah — pesanan transfer pending untuk diuji verifikasi |
| Mitra | `mitra@terasusaha.id` | `Mitra#2026` | Warung Bu Sari — **Plus** aktif (sisa ±5 hari), 1 banner slot terpakai |
| Mitra | `mitra2@terasusaha.id` | `Mitra#2026` | Kopi & Roti Teras — **Go** aktif (sisa ±20 hari), 2 banner slot |
| Mitra | `mitra3@terasusaha.id` | `Mitra#2026` | Dapur Sayur Segar — **Reguler**, punya top up menunggu verifikasi |
| Admin | `admin@terasusaha.id` | `Admin#2026` | Akses penuh `/admin` |

Data seed mencakup 3 mitra, 21 produk, 10 pesanan dengan berbagai status (`ord_seed_01`…`ord_seed_10`), beberapa top up (`top_seed_*`), dan 3 banner. Seluruh angka dihasilkan konsisten dari transaksi seed — tidak ada statistik karangan. Stok produk seed tidak dipotong oleh pesanan seed; ini disengaja agar stok awal mudah diprediksi.

---

## Aturan Bisnis Hasil Audit

Semua angka dipusatkan di **`src/config/business.ts`** dan diuji di `tests/unit/business.test.ts` + `tests/integration/*`.

| Aturan | Nilai |
|---|---|
| Batas waktu pembayaran pesanan (transfer) | **30 menit** → otomatis `dibatalkan`, stok + poin dikembalikan |
| Batas waktu top up | **30 menit** → `kedaluwarsa` (admin masih dapat menyetujui bila dana benar-benar masuk) |
| Rentang top up | Rp10.000 – Rp10.000.000 |
| Poin pembeli saat pesanan selesai | **+5 poin/porsi** |
| Poin mitra saat pesanan selesai | **+10 poin/porsi** |
| Poin selamat datang | Pelanggan **50**, Mitra **80** |
| Penukaran poin saat checkout | **300 poin = Rp1.000** diskon; blok dibatasi `min(poin/300, subtotal/1000)` |
| Slot banner tambahan | **250 poin** |
| Slot produk unggulan tambahan (Plus/Go) | **200 poin** |
| Paket **Reguler** | Biaya admin **Rp1.000/porsi**, 0 slot banner, AI **2/hari** |
| Paket **Plus** | **Rp15.000 / 7 hari**, biaya admin **Rp500/porsi**, **1** slot banner, AI **10/hari** |
| Paket **Go** | **Rp50.000 / 30 hari** (atau **Rp35.000** upgrade dari Plus aktif), biaya admin **Rp100/porsi**, **2** slot banner, AI **20/hari** |
| Halaman toko eksklusif & direktori | Hanya untuk mitra **Plus/Go aktif** (Reguler tetap dapat berjualan lewat produk di katalog) |
| Produk unggulan di banner | Hanya tampil bila mitra masih berlangganan aktif & masa promosi belum habis |

**Catatan selisih brief:** brief menyebut "Plus Rp35.000 / Go Rp50.000". Angka yang benar-benar diterapkan di LarisinYuk (dan dipakai di sini) adalah **Plus Rp15.000/7 hari** dan **Go Rp50.000/30 hari**, dengan **Rp35.000 sebagai harga khusus upgrade Plus → Go**. Nilai ini dapat diubah di satu tempat (`src/config/business.ts`).

**Catatan biaya admin:** biaya admin dicatat per pesanan selesai (`adminFeeTotal`) sebagai **data pelaporan** untuk analitik mitra & admin. Aplikasi **tidak** memotong saldo mitra atau memindahkan dana secara otomatis.

Aturan lain:
- Perpanjangan paket yang sama menambah durasi dari tanggal kedaluwarsa berjalan (bukan dari sekarang).
- Upgrade Plus → Go dihitung mulai sekarang, Plus aktif dibatalkan, `isPlus=0`.
- Membeli Plus saat Go masih aktif ditolak (`GO_STILL_ACTIVE`).
- Pembelian langganan memakai saldo; gagal bila saldo kurang (tidak ada perubahan apa pun).
- Diskon multi-toko dialokasikan proporsional terhadap subtotal tiap toko (pembulatan rupiah ke toko terakhir), blok poin dialokasikan dengan metode sisa terbesar (seri dimenangkan toko dengan urutan lebih awal).
- Satu checkout menghasilkan satu pesanan per toko.

---

## Alur Status Pesanan & Top Up

### Pesanan

`menunggu_pembayaran` → `menunggu_verifikasi` → `diproses` → `siap` → `selesai` (final), serta `dibatalkan` / `ditolak` (final).

| Aktor | Transisi yang diizinkan |
|---|---|
| Pelanggan | `menunggu_pembayaran → dibatalkan`; `menunggu_verifikasi → dibatalkan`; unggah/ganti bukti selama belum final & transfer |
| Mitra (pemilik toko) | `menunggu_verifikasi → diproses \| ditolak`; `diproses → siap \| ditolak`; `siap → selesai` |
| Admin | `menunggu_pembayaran → dibatalkan`; `menunggu_verifikasi → diproses \| ditolak \| dibatalkan`; `diproses → siap \| ditolak \| dibatalkan`; `siap → selesai \| dibatalkan` |
| Sistem (maintenance) | `menunggu_pembayaran` lewat batas waktu → `dibatalkan` |

- Pembatalan/penolakan mengembalikan **stok**, **poin yang ditukar**, dan **saldo** (hanya bila pesanan sudah terverifikasi & dibayar saldo).
- `ditolak` selalu membutuhkan alasan (min. 3 karakter).
- Poin penyelesaian diberikan **tepat sekali** (dijaga flag `pointsAwarded`); transisi final ditolak dengan `ORDER_FINAL`.
- Bukti transfer: `menunggu_pembayaran → menunggu_verifikasi` saat pelanggan mengunggah bukti; pesanan dengan bukti tidak dibatalkan otomatis oleh expiry (admin/mitra yang memutuskan).

### Top Up

`menunggu_pembayaran` → `menunggu_verifikasi` → `disetujui` (final) / `ditolak` (final); `kedaluwarsa` setelah 30 menit.

- Menyetujui top up **idempotent**: persetujuan kedua/ketiga ditolak `TOPUP_ALREADY_APPROVED`, saldo hanya bertambah sekali, satu baris ledger.
- Top up `kedaluwarsa` masih dapat disetujui bila dana benar-benar masuk; `kedaluwarsa` + unggah bukti kembali ke `menunggu_verifikasi`.
- Penolakan wajib beralasan dan final (`TOPUP_REJECTED` / `TOPUP_ALREADY_REJECTED`).

---

## Arsitektur & Struktur Folder

```
src/
  app/                     # Route App Router (halaman + API)
    (auth)/                # login, register, forgot-password
    admin/                 # dasbor admin (9 halaman)
    mitra/                 # dasbor mitra (8 halaman)
    customer/              # pesanan, dompet, reward, profil
    chat/                  # chat internal (daftar percakapan + panel WebSocket)
    api/                   # auth/google, ai/*, chat/* (termasuk WS /api/chat/ws), cart, products, orders/export, upload, files, geo/search, cron/maintenance, health
    products/[id]/, stores/, stores/[id]/, explore/, checkout/, onboarding/
  actions/                 # Server Actions (auth, order, wallet, mitra, admin)
  components/              # brand, dashboard, maps, shared, site, ui (primitives + rupiah-input)
  config/business.ts       # SEMUA aturan bisnis teraudit
  constants/               # status maps (termasuk label LarisinYuk), demo accounts, site
  lib/
    auth/                  # password (scrypt), session (cookie), guard
    business/              # pricing, order-status (matriks transisi)
    db/                    # schema.sql, connection (SQLite + transaksi), seed
    ai.ts, chat-broadcast.ts, csv.ts, format.ts, maps.ts, storage.ts, utils.ts, errors.ts
  services/                # logika bisnis server (checkout, order, wallet, membership, mitra, admin, catalog, cart, auth, ledger, maintenance, chat)
  stores/cart-store.ts     # Zustand + persist
  types/models.ts          # tipe domain
server.mjs                 # server kustom Next.js + WebSocket chat di port yang sama
scripts/                   # reset-db.mjs, import-legacy.mjs
tests/
  unit/                    # business rules, format, keamanan, peta, CSV
  integration/             # checkout, wallet & membership, pesanan, highlight, maintenance (SQLite in-memory + seed)
  e2e/                     # Playwright smoke
data/                      # (gitignored) terasusaha.db + uploads/
public/images/             # aset gambar seed & placeholder
index.html                 # referensi LarisinYuk lama (tidak dipakai)
```

Prinsip utama:
- **Server adalah sumber kebenaran.** Harga, stok, diskon, poin, saldo, peran, dan kepemilikan dicek ulang di server action/service; tidak ada mutasi saldo/poin/stok di sisi klien.
- **Atomik.** Checkout, transisi pesanan, persetujuan top up, pembelian langganan, dan penukaran slot berjalan dalam `transaction()` (`BEGIN IMMEDIATE`, mendukung nested call).
- **Ledger.** Setiap perubahan saldo lewat `addWallet` (menolak saldo negatif); setiap perubahan poin lewat `addPoints` (menolak poin negatif).
- **Jejak audit.** Aksi penting ditulis ke `audit_logs`; riwayat status pesanan di `order_events`; tidak ada hard delete untuk data bisnis (memakai status/`removedAt`/`deletedAt`).
- **Halaman dinamis.** Root layout memakai `dynamic = "force-dynamic"`; `cookies()`, `params`, dan `searchParams` mengikuti API async Next.js 16.

### Peta rute utama

| Rute | Akses |
|---|---|
| `/`, `/explore`, `/stores`, `/stores/[id]`, `/products/[id]` | Publik |
| `/login`, `/register`, `/forgot-password`, `/onboarding` | Publik / setelah login |
| `/checkout`, `/customer/*` | Pelanggan yang login (checkout juga butuh no. WA & alamat) |
| `/mitra/*` | Mitra yang login |
| `/admin/*` | Admin yang login |
| `/chat` | Semua pengguna login (chat internal; `?with=<userId>` membuka percakapan) |
| `/api/health`, `/api/products`, `/api/geo/search` | Publik |
| `/api/ai/*`, `/api/cart`, `/api/upload` | Pengguna login |
| `/api/chat/threads`, `/api/chat/messages`, `/api/chat/read`, `/api/chat/ws` | Pengguna login (WS diautentikasi lewat cookie sesi saat upgrade) |
| `/api/orders/export` | Mitra (pesanannya) / admin (semua) |
| `/api/cron/maintenance` | Hanya header `x-cron-secret` / `Authorization: Bearer` yang cocok dengan `CRON_SECRET` (`503` bila belum diset, `401` bila salah) |
| `/api/files/[...path]` | Publik (file unggahan lokal) |

---

## Keamanan & Perbaikan dari LarisinYuk

Bug dan celah pada `index.html` lama yang diperbaiki:

1. **Kredensial demo plaintext hardcoded** dihapus dari kode klien; password di-hash `scrypt` (salt acak) dan hanya diverifikasi di server.
2. **Kunci Gemini & konfigurasi sensitif** tidak lagi ada di HTML/bundle; hanya di environment server. Panggilan AI hanya dari route handler server.
3. **Mutasi saldo, poin, dan stok di klien** dipindah sepenuhnya ke server dengan transaksi atomik serta pengecekan bersyarat (`UPDATE ... WHERE stock >= ?`), mencegah stok minus & double-spend.
4. **Persetujuan top up tidak idempotent** → sekarang dijaga status final + transaksi; tidak ada kredit ganda.
5. **Verifikasi bukti otomatis** diganti verifikasi eksplisit oleh mitra/admin; bukti transfer harus melalui alur status.
6. **XSS melalui `innerHTML`** dihilangkan; semua render memakai React (escaping otomatis) dan URL divalidasi (`isHttpUrl`, `safeRedirect`).
7. **CSV injection** dicegah dengan `sanitizeCsvCell` (awalan apostrof untuk sel berawalan `= + - @ tab CR`, kutip ganda, BOM UTF-8, CRLF).
8. **Hard delete** diganti status/soft-delete + jejak audit.
9. **Otorisasi peran di server**: setiap halaman dilindungi `requireUser`/`requireRole`, setiap aksi memeriksa kepemilikan (mitra hanya produk/pesanan tokonya, pelanggan hanya pesanannya). Tidak ada pendaftaran admin publik.
10. **Validasi input** dengan Zod di server action + validasi URL bukti, batas ukuran/tipe upload, dan penamaan file acak.
11. **Open redirect** dicegah pada parameter `next` (`safeRedirect`).
12. **Sesi** disimpan di tabel `sessions` (token acak 256-bit, cookie `httpOnly`, `sameSite=lax`, `secure` di produksi), kedaluwarsa dibersihkan maintenance.

---

## Pengujian

### Unit & integrasi (Vitest)

```bash
npm run test
```

- `tests/unit/business.test.ts` — paket aktif, limit paket, harga & periode langganan, blok redeem, alokasi diskon & blok poin, pengelompokan per toko, matriks transisi status.
- `tests/unit/format-utils.test.ts` — format rupiah/tanggal/zona Asia/Jakarta, `timeAgo`, `safeRedirect`, `slugify`, `haversineKm`, URL validation.
- `tests/unit/security-maps.test.ts` — hash & kekuatan password, parsing URL Google Maps, URL peta, sanitasi CSV.
- `tests/integration/checkout.test.ts` — checkout saldo multi-toko (diskon, stok, saldo, poin, ledger, audit, keranjang), rollback saat gagal, toko tutup/nonaktif/habis, transfer + bukti, kedaluwarsa 30 menit & pemulihan stok/poin, unggah bukti.
- `tests/integration/wallet-membership.test.ts` — validasi top up, bukti, approve idempotent & tanpa double-spend, penolakan, kedaluwarsa & persetujuan terlambat, Plus/Go/upgrade/perpanjangan, `GO_STILL_ACTIVE`, saldo kurang.
- `tests/integration/orders-highlights.test.ts` — penyelesaian pesanan & poin sekali, biaya admin per paket, penolakan beralasan, pembatalan & refund, promosi produk/slot, penukaran poin, maintenance (paket, banner, sesi, membership).

**Hasil terakhir: 6 file uji, 122 tes lulus.**

### End-to-end (Playwright)

```bash
npx playwright install chromium   # sekali
npm run test:e2e
```

`tests/e2e/smoke.spec.ts` menguji: halaman publik, pengalihan halaman terlindungi, login tiap peran, otorisasi lintas peran, alur tamu menambah produk → login saat checkout → bayar saldo, dan pencarian di halaman jelajah. **Hasil terakhir: 8 tes lulus.**

> Uji e2e membuat pesanan nyata di database yang dipakai server. Jalankan `npm run db:reset` (lalu mulai ulang server) untuk mengembalikan data demo bersih.

---

## Skrip & Migrasi Data Lama

Skrip Node biasa tidak memuat `.env.local`; ekspor `DATABASE_PATH` di shell bila database Anda tidak di lokasi default.

### `scripts/reset-db.mjs`

```bash
npm run db:reset                 # hapus data/terasusaha.db (+ -wal, -shm, -journal)
npm run db:reset -- --uploads    # hapus juga data/uploads
```

Setelah reset, mulai ulang server. Bila `SEED_DEMO` bukan `"false"`, data demo dibuat ulang otomatis.

### `scripts/import-legacy.mjs`

Mengimpor export Firestore LarisinYuk (`users`, `products`, `orders`, `topups`) ke SQLite TerasUsaha.

```bash
npm run db:reset
node scripts/import-legacy.mjs <folder-atau-file-json> [--with-suspended-users]
npm run import:legacy -- ./data-export
```

- Input boleh berupa folder berisi `users.json`, `products.json`, `orders.json`, `topups.json`, atau satu file JSON `{ "users": [...], ... }`. Elemen boleh dokumen langsung atau `{ id, data }`.
- **Database harus kosong** (tidak ada pengguna); impor menolak jika sudah berisi data. Semua perubahan berjalan dalam satu transaksi — gagal di tengah = rollback penuh.
- **Password Firebase lama tidak dapat dimigrasikan.** Semua akun hasil impor memiliki `passwordHash = null`; pengguna harus memakai "Lupa password" (ditangani admin di `/admin/users`) atau admin menyetel password baru.
- Saldo & poin pengguna disalin apa adanya. Top up berstatus "Selesai" **tidak** dikreditkan lagi.
- Label status lama dipetakan ke status baru (`LEGACY_ORDER_STATUS_MAP`, `LEGACY_TOPUP_STATUS_MAP`); nilai tak dikenal dilewati dan dilaporkan. Status `"Sedang Dikemas"` → `diproses`, `"Sedang Dikirim"` → `siap`.
- Gambar base64/data URL tidak disimpan ke database: foto produk memakai placeholder, bukti transfer lama memakai placeholder dan dihitung di laporan.
- ID lama dipertahankan; `orderNumber` lama dipakai bila sudah berformat `TU-`, selain itu dibuatkan nomor `TU-YYMMDD-L###`.
- Kategori bawaan dibuat otomatis; kategori produk yang tidak dikenal jatuh ke "Makanan Berat" (tinjau manual setelah impor).
- Ringkasan impor dicetak ke terminal (jumlah diimpor/dilewati, peringatan, status tak dikenal) dan dicatat di `audit_logs` (`impor_legacy`).

Urutan aman: `npm run db:reset` → jalankan impor sebelum membuka aplikasi → mulai ulang server.

---

## Keterbatasan yang Diketahui

- **SQLite lokal** cocok untuk satu instance server dengan disk persisten. Untuk multi-instance/serverless murni, `data/` harus berada di volume bersama atau backend perlu diganti.
- **`node:sqlite` masih eksperimental** di Node 22 dan mencetak `ExperimentalWarning`; ini normal.
- **Belum ada layanan email**: reset password manual oleh admin; tidak ada verifikasi email atau notifikasi email otomatis. Tombol chat ke mitra/pembeli/admin kini memakai **chat internal** (`/chat`, WebSocket di port utama), bukan tautan `wa.me`; nomor WhatsApp tetap disimpan sebagai data kontak/telepon.
- **Supabase Storage belum dikonfigurasi** di `.env.local` saat ini (lihat [Status Integrasi](#status-integrasi-eksternal)). Google OAuth sudah dikonfigurasi, tetapi redirect URI-nya terikat pada domain `https://terasusaha.sensrvr.my.id` yang terdaftar di Google Cloud Console.
- **Kunci Gemini sudah dirotasi**; kunci lama yang berasal dari HTML publik tidak lagi dipakai dan sebaiknya dinonaktifkan di Google AI Studio.
- **Upload disk lokal** (`data/uploads`) tidak ikut terhapus oleh `db:reset` kecuali dengan `--uploads`; file tidak memiliki pembersihan otomatis.
- **Maintenance** berjalan otomatis (lazy, maks. tiap 15 detik per proses saat ada pengguna aktif) dan dapat dipicu lewat `GET`/`POST /api/cron/maintenance` dengan header rahasia `CRON_SECRET`. Tanpa cron eksternal pun expiry tetap berjalan selama ada lalu lintas.
- **Peta & pencarian alamat** membutuhkan akses internet ke OpenStreetMap/Nominatim; tanpa internet, koordinat tetap bisa diisi manual atau lewat link Google Maps.
- **AI Koki** bergantung pada ketersediaan & kuota kunci Gemini; kuota harian dihitung per pengguna per hari zona Asia/Jakarta dan hanya terpakai bila panggilan sukses.
- **E2E** memakai data demo live; tidak diisolasi dengan database terpisah secara otomatis.
- `index.html` lama tetap ada di root sebagai referensi dan diabaikan ESLint.

---

## Catatan Deploy Produksi

1. Gunakan Node 22.20+; jalankan `npm ci && npm run build && npm run start` (atau deploy ke host yang mendukung Node 22).
2. Setel environment produksi: `NEXT_PUBLIC_APP_URL` (domain publik yang juga terdaftar sebagai Authorized JavaScript origin & Authorized redirect URI di Google Cloud Console), `SESSION_SECRET` acak panjang, `SEED_DEMO=false`, opsional `DATABASE_PATH` ke volume persisten, `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`/`GOOGLE_REDIRECT_URI`, serta kunci integrasi yang diinginkan. Build ulang Docker dengan `--build-arg NEXT_PUBLIC_APP_URL=https://domain-anda`.
3. **Jangan pernah menjalankan seed demo di produksi.** Jika database sudah berisi data (impor legacy), seed otomatis dilewati.
4. Siapkan backup untuk file database + folder upload (atau gunakan Supabase Storage).
5. (Opsional) Jadwalkan cron eksternal: `POST https://<domain>/api/cron/maintenance` dengan header `x-cron-secret: <CRON_SECRET>`.
6. Pastikan kunci Gemini hanya diisi lewat environment variable server (Coolify/host), bukan di kode atau file yang ikut ter-commit; nonaktifkan kunci lama yang pernah tertanam di `index.html`. Untuk perbaikan AI Koki di produksi: perbarui `GEMINI_API_KEY` (kunci baru) dan opsional `GEMINI_MODEL=gemini-3-flash-preview` di Coolify, lalu **redeploy** image terbaru (yang memuat `server.mjs`, `ws`, input rupiah berformat titik, dan chat internal). Tidak perlu membuka port baru; cukup pastikan domain HTTPS meneruskan WebSocket di port yang sama. Setelah deploy, cek `/api/health`, login, buka `/chat`, dan coba AI Koki sekali.

---

© 2026 TerasUsaha. Tumbuh Bersama, Mulai dari Teras.
