<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

## Anti-AI-Slop Guidelines (TerasUsaha)

Aturan ini wajib diikuti setiap kali membuat atau mengubah UI, copy, komponen, atau fitur di proyek ini.

### Bahasa dan Copy
- Seluruh teks UI menggunakan **bahasa Indonesia** yang ringkas, hangat, profesional, dan spesifik.
- **Dilarang memakai em dash (`—`)** di copy UI yang dirender. Gunakan koma, titik, titik dua, atau tanda hubung biasa (`-`).
- Hindari gaya bahasa template AI: kalimat berlebihan, hiperbola pemasaran, ajakan generik ("Tingkatkan bisnis Anda sekarang!"), dan emoji dekoratif. Gunakan kalimat yang menjelaskan manfaat atau langkah konkret.
- Pesan error harus menjelaskan masalah dan langkah berikutnya, bukan sekadar "Terjadi kesalahan".
- Jangan menampilkan detail internal yang tidak relevan ke pengguna, termasuk nama model AI, kunci API, path server, atau stack trace.
- Tulis status kosong, loading, sukses, dan gagal secara jujur dan manusiawi.

### Identitas Visual
- Arah desain: **editorial dan premium**, rapi, tenang, dan padat informasi tanpa terasa sesak.
- Tipografi: **Plus Jakarta Sans** untuk judul dan **Inter** untuk isi. Gunakan hierarki ukuran, bobot, dan spacing yang tegas.
- Palet: hijau hutan sebagai warna utama, permukaan terang hangat, garis tipis, dan aksen amber/warm secara hemat. Gunakan token desain yang sudah ada di proyek, bukan warna acak.
- **Hindari ciri khas AI slop berikut:**
  - gradasi ungu/biru generik atau gradasi dekoratif tanpa fungsi;
  - glow neon, shadow berlebihan, dan efek blur/glassmorphism berlebihan;
  - orb, blob, bokeh, partikel, atau bentuk mengambang dekoratif;
  - overload pill/badge dan ikon yang tidak memperjelas aksi;
  - kartu di dalam kartu tanpa alasan struktural;
  - animasi berlebihan atau gerakan yang mengganggu.
- Gunakan border tipis, radius terkendali, whitespace lega, dan satu CTA utama per area. Hindari kompetisi visual yang tidak perlu.
- Watermark kredit harus tetap halus dan tidak menutupi konten, dengan teks persis: `Web ini dibuat oleh Faiz Resta Aryasena dan Girindhra Luhpari Absullah`.

### Interaksi dan Aksesibilitas
- Gunakan elemen semantik dan label `aria-*` yang sesuai.
- Semua elemen interaktif harus dapat dijangkau keyboard dan memiliki focus state yang jelas.
- Kontras teks harus memadai; status tidak boleh dibedakan hanya lewat warna.
- Target sentuh minimal nyaman di mobile (sekitar 44px), dan layout harus diuji untuk layar kecil maupun desktop.
- Hormati `prefers-reduced-motion` untuk animasi.
- Jangan mengorbankan alur yang sudah ada (keranjang, checkout, auth, pesanan, dompet, chat) saat melakukan refactor visual.

### Data dan Kejujuran Produk
- Semua angka, statistik, ulasan, dan status harus berasal dari database atau state nyata. **Jangan mengarang data, testimoni, atau angka demo yang tidak ditandai.**
- Jangan menampilkan fitur/integrasi seolah aktif bila belum dikonfigurasi. Tampilkan status apa adanya.
- Gunakan empty state dan error state yang informatif.
- Nama model AI tidak boleh muncul di UI; konfigurasi model hanya di server.
- Nominal rupiah di input harus memakai `RupiahInput` (format titik ribuan otomatis) sementara nilai yang dikirim ke server tetap digit murni.

### Implementasi
- Reuse komponen dan token yang sudah ada (`src/components/ui/*`, `src/components/shared/*`, `src/lib/format.ts`, `src/components/ui/rupiah-input.tsx`) sebelum membuat komponen baru.
- Jangan menduplikasi logika bisnis atau mutasi saldo/stok/poin di klien; server adalah sumber kebenaran.
- Jaga perubahan tetap fokus dan konsisten dengan pola file di sekitarnya.
- Sebelum menyelesaikan tugas, jalankan verifikasi yang relevan: `tsc --noEmit`, `eslint .`, `vitest run`, dan `next build` bila perubahan menyentuh kode aplikasi. Periksa juga copy yang dirender agar tidak mengandung em dash dan tampil benar di mobile maupun desktop.

