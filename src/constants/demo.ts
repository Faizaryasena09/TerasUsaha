/** Akun demo yang dibuat oleh seed (hanya untuk pengembangan/demo; jangan dipakai di produksi). */
export const DEMO_LOGIN_ACCOUNTS = [
  { role: "Pelanggan", email: "pembeli@terasusaha.id", password: "Pembeli#2026", hint: "Budi · saldo & poin" },
  { role: "Mitra Plus", email: "mitra@terasusaha.id", password: "Mitra#2026", hint: "Warung Bu Sari" },
  { role: "Mitra Go", email: "mitra2@terasusaha.id", password: "Mitra#2026", hint: "Kopi & Roti Teras" },
  { role: "Mitra Reguler", email: "mitra3@terasusaha.id", password: "Mitra#2026", hint: "Dapur Sayur Segar" },
  { role: "Admin", email: "admin@terasusaha.id", password: "Admin#2026", hint: "Pusat kendali" },
] as const;
