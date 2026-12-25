import { describe, expect, it } from "vitest";
import {
  excerpt,
  formatDate,
  formatDateTime,
  formatNumber,
  formatRupiah,
  initials,
  localDateKey,
  parseRupiahInput,
  timeAgo,
  toWhatsAppNumber,
} from "@/lib/format";
import { clamp, formatRupiahInput, haversineKm, isHttpUrl, safeRedirect, slugify } from "@/lib/utils";

describe("format uang", () => {
  it("formatRupiah memakai pemisah ribuan Indonesia", () => {
    expect(formatRupiah(15000)).toBe("Rp 15.000");
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(1_250_000)).toBe("Rp 1.250.000");
    expect(formatRupiah(-2500)).toBe("Rp -2.500");
  });

  it("formatRupiah membulatkan pecahan dan menangani nilai tidak valid", () => {
    expect(formatRupiah(15000.4)).toBe("Rp 15.000");
    expect(formatRupiah(15000.6)).toBe("Rp 15.001");
    expect(formatRupiah(null)).toBe("Rp 0");
    expect(formatRupiah(undefined)).toBe("Rp 0");
    expect(formatRupiah(Number.NaN)).toBe("Rp 0");
  });

  it("formatNumber menghasilkan angka tanpa Rp", () => {
    expect(formatNumber(15000)).toBe("15.000");
    expect(formatNumber(0)).toBe("0");
  });

  it("parseRupiahInput menerima string berformat maupun angka", () => {
    expect(parseRupiahInput("Rp 15.000")).toBe(15000);
    expect(parseRupiahInput("15.000")).toBe(15000);
    expect(parseRupiahInput("15000")).toBe(15000);
    expect(parseRupiahInput("")).toBe(0);
    expect(parseRupiahInput(null)).toBe(0);
    expect(parseRupiahInput("abc")).toBe(0);
    expect(parseRupiahInput(12500.6)).toBe(12501);
    expect(parseRupiahInput(Number.NaN)).toBe(0);
  });

  it("formatRupiahInput memformat digit untuk input form", () => {
    expect(formatRupiahInput(15000)).toBe("15.000");
    expect(formatRupiahInput("15000")).toBe("15.000");
    expect(formatRupiahInput("")).toBe("");
    expect(formatRupiahInput(null)).toBe("");
  });
});

describe("format tanggal & waktu", () => {
  it("localDateKey memakai zona Asia/Jakarta (UTC+7)", () => {
    expect(localDateKey("2026-12-24T18:30:00.000Z")).toBe("2026-12-25");
    expect(localDateKey("2026-12-25T16:59:59.000Z")).toBe("2026-12-25");
    expect(localDateKey("2026-12-25T17:00:00.000Z")).toBe("2026-12-26");
    expect(localDateKey(new Date("2026-01-01T00:00:00.000Z"))).toBe("2026-01-01");
  });

  it("formatDate & formatDateTime menangani nilai kosong/tidak valid", () => {
    expect(formatDate(null)).toBe("-");
    expect(formatDate(undefined)).toBe("-");
    expect(formatDate("bukan-tanggal")).toBe("-");
    expect(formatDateTime("")).toBe("-");
    expect(formatDateTime("bukan-tanggal")).toBe("-");

    const formattedDate = formatDate("2026-12-25T03:00:00.000Z");
    expect(formattedDate).toContain("2026");
    expect(formattedDate).toContain("25");
    const formattedDateTime = formatDateTime("2026-12-25T03:00:00.000Z");
    expect(formattedDateTime).toContain("2026");
    expect(formattedDateTime).toMatch(/\d{2}[.:]\d{2}/);
  });

  it("timeAgo memberi label relatif berbahasa Indonesia", () => {
    const now = new Date("2026-12-25T10:00:00.000Z");
    const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
    expect(timeAgo(null, now)).toBe("-");
    expect(timeAgo(ago(30_000), now)).toBe("baru saja");
    expect(timeAgo(ago(5 * 60_000), now)).toBe("5 menit lalu");
    expect(timeAgo(ago(2 * 3_600_000), now)).toBe("2 jam lalu");
    expect(timeAgo(ago(3 * 86_400_000), now)).toBe("3 hari lalu");
    expect(timeAgo(ago(-60_000), now)).toBe("baru saja");
  });
});

describe("utilitas teks & kontak", () => {
  it("toWhatsAppNumber menormalkan nomor Indonesia ke awalan 62", () => {
    expect(toWhatsAppNumber("0812-3456-7890")).toBe("6281234567890");
    expect(toWhatsAppNumber("+62 812 3456 7890")).toBe("6281234567890");
    expect(toWhatsAppNumber("6281234567890")).toBe("6281234567890");
    expect(toWhatsAppNumber("")).toBe("");
    expect(toWhatsAppNumber(null)).toBe("");
  });

  it("initials mengambil huruf awal nama depan & belakang", () => {
    expect(initials("Budi Santoso")).toBe("BS");
    expect(initials("Siti Aminah Putri")).toBe("SP");
    expect(initials("Sari")).toBe("S");
    expect(initials(null)).toBe("T");
    expect(initials("   ")).toBe("T");
  });

  it("excerpt memotong teks panjang dan merapikan spasi", () => {
    const short = excerpt("  halo   dunia  ", 50);
    expect(short).toBe("halo dunia");
    const long = excerpt("a".repeat(50), 10);
    expect(long.length).toBe(10);
    expect(long.startsWith("aaaaaaaaa")).toBe(true);
  });

  it("slugify membuat slug huruf kecil yang aman", () => {
    expect(slugify("Kopi & Roti Teras!")).toBe("kopi-roti-teras");
    expect(slugify("  Ünïcode Café ")).toBe("unicode-cafe");
    expect(slugify("Makanan Berat 2")).toBe("makanan-berat-2");
    expect(slugify("---")).toBe("");
    expect(slugify("a".repeat(100)).length).toBeLessThanOrEqual(60);
  });
});

describe("safeRedirect", () => {
  it("mengizinkan path internal", () => {
    expect(safeRedirect("/orders")).toBe("/orders");
    expect(safeRedirect("/admin/users?q=a@b.c", "/")).toBe("/admin/users?q=a@b.c");
  });

  it("menolak open redirect dan skema berbahaya", () => {
    expect(safeRedirect("//evil.com")).toBe("/");
    expect(safeRedirect("https://evil.com")).toBe("/");
    expect(safeRedirect("javascript:alert(1)")).toBe("/");
    expect(safeRedirect("orders")).toBe("/");
    expect(safeRedirect(null)).toBe("/");
    expect(safeRedirect(undefined, "/login")).toBe("/login");
    expect(safeRedirect("", "/login")).toBe("/login");
    expect(safeRedirect("//evil.com", "/login")).toBe("/login");
  });
});

describe("utilitas angka & geo", () => {
  it("clamp membatasi nilai dalam rentang", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(99, 0, 10)).toBe(10);
  });

  it("isHttpUrl hanya menerima http/https", () => {
    expect(isHttpUrl("https://terasusaha.id")).toBe(true);
    expect(isHttpUrl("http://localhost:3000")).toBe(true);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("/explore")).toBe(false);
    expect(isHttpUrl("bukan url")).toBe(false);
  });

  it("haversineKm menghitung jarak dengan benar (dibulatkan 1 desimal)", () => {
    const same = haversineKm(-7.7928, 110.3659, -7.7928, 110.3659);
    expect(same).toBe(0);

    // Jakarta (Monas) -> Bandung (Gedung Sate) sekitar 116-120 km garis lurus.
    const jktBdg = haversineKm(-6.1754, 106.8272, -6.9025, 107.6188);
    expect(jktBdg).not.toBeNull();
    expect(jktBdg as number).toBeGreaterThan(110);
    expect(jktBdg as number).toBeLessThan(130);

    // Simetri & nilai 1 derajat lintang ~111.2 km.
    const oneDegree = haversineKm(0, 0, 1, 0);
    expect(oneDegree).toBe(111.2);
    expect(haversineKm(1, 0, 0, 0)).toBe(oneDegree);
  });

  it("haversineKm mengembalikan null untuk koordinat tidak lengkap", () => {
    expect(haversineKm(null, 110, -7, 110)).toBeNull();
    expect(haversineKm(-7, undefined, -7, 110)).toBeNull();
    expect(haversineKm(-7, 110, Number.NaN, 110)).toBeNull();
    expect(haversineKm(Number.POSITIVE_INFINITY, 110, -7, 110)).toBeNull();
  });
});
