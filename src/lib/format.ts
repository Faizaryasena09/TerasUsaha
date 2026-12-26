const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

const timeFormatter = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const dayFormatter = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Jakarta",
});

/** 15000 → "Rp 15.000" */
export function formatRupiah(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  return `Rp ${rupiahFormatter.format(Number.isFinite(n) ? Math.round(n) : 0)}`;
}

/** 15000 → "15.000" (tanpa "Rp") */
export function formatNumber(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  return rupiahFormatter.format(Number.isFinite(n) ? Math.round(n) : 0);
}

/** "15.000" / "Rp 15.000" → 15000 */
export function parseRupiahInput(value: string | number | null | undefined): number {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : 0;
  if (!value) return 0;
  const digits = String(value).replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return dateTimeFormatter.format(d);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return dateFormatter.format(d);
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return timeFormatter.format(d);
}

export function formatDay(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return dayFormatter.format(d);
}

/** Selisih waktu ringkas dalam bahasa Indonesia: "5 menit lalu", "2 jam lalu", dst. */
export function timeAgo(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "-";
  const then = new Date(iso);
  const diff = Math.max(0, now.getTime() - then.getTime());
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return formatDate(iso);
}

export function initials(name: string | null | undefined): string {
  const parts = String(name || "T").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "T";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** YYYY-MM-DD (zona Asia/Jakarta) untuk pengelompokan tanggal. */
export function localDateKey(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** "0812-3456-7890" → "6281234567890" untuk tautan wa.me */
export function toWhatsAppNumber(phone: string | null | undefined): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

export function excerpt(text: string | null | undefined, length = 96): string {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= length) return clean;
  return `${clean.slice(0, length - 1).trimEnd()}…`;
}


/** Slug URL toko dari nama toko. */
export function slugifyStoreName(name: string | null | undefined): string {
  const base = String(name || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || "toko";
}


export const RESERVED_STORE_SLUGS = new Set([
  "admin","api","chat","checkout","customer","explore","login","mitra","onboarding","products","register","stores","forgot-password","manifest.json","favicon.ico","robots.txt","sitemap.xml"
]);

export function normalizeStoreSlug(input: string | null | undefined): string {
  return String(input || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
