import { describe, expect, it } from "vitest";
import { hashPassword, isStrongEnoughPassword, PASSWORD_MIN_LENGTH, verifyPassword } from "@/lib/auth/password";
import {
  googleMapsSearchUrl,
  openStreetMapDirectionsUrl,
  parseGoogleMapsUrl,
} from "@/lib/maps";
import { csvEscape, sanitizeCsvCell, toCsv } from "@/lib/csv";

describe("password hashing (scrypt)", () => {
  it("menghasilkan format scrypt:<salt>:<hash> dengan salt acak", () => {
    const first = hashPassword("Pembeli#2026");
    const second = hashPassword("Pembeli#2026");
    expect(first).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(first).not.toBe(second);
    expect(first.split(":")[1]).not.toBe(second.split(":")[1]);
  });

  it("memverifikasi password benar dan menolak yang salah", () => {
    const stored = hashPassword("Rahasia#123");
    expect(verifyPassword("Rahasia#123", stored)).toBe(true);
    expect(verifyPassword("rahasia#123", stored)).toBe(false);
    expect(verifyPassword("Rahasia#123 ", stored)).toBe(false);
    expect(verifyPassword("", stored)).toBe(false);
  });

  it("menolak hash kosong, rusak, atau format tak dikenal", () => {
    expect(verifyPassword("apa saja", null)).toBe(false);
    expect(verifyPassword("apa saja", undefined)).toBe(false);
    expect(verifyPassword("apa saja", "")).toBe(false);
    expect(verifyPassword("apa saja", "plaintext")).toBe(false);
    expect(verifyPassword("apa saja", "bcrypt:abc:def")).toBe(false);
    expect(verifyPassword("apa saja", "scrypt::")).toBe(false);
    expect(verifyPassword("apa saja", "scrypt:salt:bukanhex")).toBe(false);
    expect(verifyPassword("apa saja", "scrypt:salt:abcd")).toBe(false);
  });

  it("password plaintext tidak pernah muncul di hash tersimpan", () => {
    const stored = hashPassword("Pembeli#2026");
    expect(stored).not.toContain("Pembeli#2026");
  });
});

describe("isStrongEnoughPassword", () => {
  it("mensyaratkan minimal 8 karakter dengan huruf dan angka", () => {
    expect(PASSWORD_MIN_LENGTH).toBe(8);
    expect(isStrongEnoughPassword("Pembeli#2026")).toBe(true);
    expect(isStrongEnoughPassword("Abcdefg1")).toBe(true);
    expect(isStrongEnoughPassword("abc1")).toBe(false);
    expect(isStrongEnoughPassword("abcdefgh")).toBe(false);
    expect(isStrongEnoughPassword("12345678")).toBe(false);
    expect(isStrongEnoughPassword("")).toBe(false);
  });

  it("menolak input bukan string", () => {
    expect(isStrongEnoughPassword(null as unknown as string)).toBe(false);
    expect(isStrongEnoughPassword(12345678 as unknown as string)).toBe(false);
  });
});

describe("parseGoogleMapsUrl", () => {
  it("mengurai koordinat dari pola @lat,lon,zoom", () => {
    expect(
      parseGoogleMapsUrl("https://www.google.com/maps/place/Warung+Bu+Sari/@-7.7928,110.3659,17z/data=!3m1!4b1"),
    ).toEqual({ lat: -7.7928, lon: 110.3659 });
  });

  it("mengurai koordinat dari data place !3dLAT!4dLON", () => {
    expect(
      parseGoogleMapsUrl("https://www.google.com/maps/place/X/data=!4m2!3m1!1s0x0:0x0!8m2!3d-7.7956!4d110.3695"),
    ).toEqual({ lat: -7.7956, lon: 110.3695 });
  });

  it("mengurai parameter q=, ll=, center=, dan %2C", () => {
    expect(parseGoogleMapsUrl("https://maps.google.com/?q=-7.7956,110.3695")).toEqual({
      lat: -7.7956,
      lon: 110.3695,
    });
    expect(parseGoogleMapsUrl("https://maps.google.com/?q=-7.79%2C110.36")).toEqual({
      lat: -7.79,
      lon: 110.36,
    });
    expect(parseGoogleMapsUrl("https://example.com/map?ll=-7.8,110.4&z=15")).toEqual({
      lat: -7.8,
      lon: 110.4,
    });
    expect(parseGoogleMapsUrl("https://example.com/?center=1.5,-2.25")).toEqual({
      lat: 1.5,
      lon: -2.25,
    });
  });

  it("menerima teks koordinat biasa dengan koma atau titik koma", () => {
    expect(parseGoogleMapsUrl("-7.79, 110.36")).toEqual({ lat: -7.79, lon: 110.36 });
    expect(parseGoogleMapsUrl("  -7.79 ; 110.36 ")).toEqual({ lat: -7.79, lon: 110.36 });
    expect(parseGoogleMapsUrl("-7.792812345,110.365912345")).toEqual({ lat: -7.792812, lon: 110.365912 });
  });

  it("mengembalikan null untuk input kosong atau tidak dikenali", () => {
    expect(parseGoogleMapsUrl(null)).toBeNull();
    expect(parseGoogleMapsUrl(undefined)).toBeNull();
    expect(parseGoogleMapsUrl("")).toBeNull();
    expect(parseGoogleMapsUrl("   ")).toBeNull();
    expect(parseGoogleMapsUrl("https://www.google.com/maps")).toBeNull();
    expect(parseGoogleMapsUrl("https://www.google.com/maps/search/kopi")).toBeNull();
    expect(parseGoogleMapsUrl("bukan link")).toBeNull();
  });

  it("menolak koordinat di luar jangkauan", () => {
    expect(parseGoogleMapsUrl("95, 200")).toBeNull();
    expect(parseGoogleMapsUrl("https://www.google.com/maps/place/X/@-95,110.36,17z")).toBeNull();
    expect(parseGoogleMapsUrl("https://maps.google.com/?q=-7.79,200.5")).toBeNull();
  });
});

describe("URL peta", () => {
  it("googleMapsSearchUrl membentuk URL pencarian koordinat", () => {
    expect(googleMapsSearchUrl(-7.79, 110.36)).toBe("https://www.google.com/maps/search/?api=1&query=-7.79,110.36");
  });

  it("openStreetMapDirectionsUrl meng-encode koordinat tujuan", () => {
    expect(openStreetMapDirectionsUrl(-7.79, 110.36)).toBe(
      "https://www.openstreetmap.org/directions?to=-7.79%2C110.36",
    );
  });
});

describe("CSV aman dari formula injection", () => {
  it("memberi awalan apostrof untuk sel yang diawali karakter formula", () => {
    expect(sanitizeCsvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(sanitizeCsvCell("+1+1")).toBe("'+1+1");
    expect(sanitizeCsvCell("-2")).toBe("'-2");
    expect(sanitizeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(sanitizeCsvCell("\t=cmd")).toBe("'\t=cmd");
    expect(sanitizeCsvCell("\r=cmd")).toBe("'\r=cmd");
    expect(sanitizeCsvCell("=HYPERLINK(\"http://evil\")")).toBe("'=HYPERLINK(\"http://evil\")");
  });

  it("membiarkan teks biasa dan mengonversi tipe lain", () => {
    expect(sanitizeCsvCell("Budi Santoso")).toBe("Budi Santoso");
    expect(sanitizeCsvCell("Rp 15.000")).toBe("Rp 15.000");
    expect(sanitizeCsvCell(15000)).toBe("15000");
    expect(sanitizeCsvCell(-5)).toBe("-5");
    expect(sanitizeCsvCell(true)).toBe("true");
    expect(sanitizeCsvCell(false)).toBe("false");
    expect(sanitizeCsvCell(null)).toBe("");
    expect(sanitizeCsvCell(undefined)).toBe("");
    expect(sanitizeCsvCell(Number.NaN)).toBe("");
  });

  it("csvEscape mengutip sel yang mengandung koma, kutip, atau baris baru", () => {
    expect(csvEscape("a,b")).toBe('"a,b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape("baris1\nbaris2")).toBe('"baris1\nbaris2"');
    expect(csvEscape("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvEscape("=SUM(A1,B1)")).toBe('"\'=SUM(A1,B1)"');
    expect(csvEscape("biasa")).toBe("biasa");
  });

  it("toCsv menambahkan BOM UTF-8, memakai CRLF, dan menyanitasi baris", () => {
    const csv = toCsv(["nama", "catatan"], [["=evil()", 'teks, "kutip"'], [15000, null]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines[0]).toBe("nama,catatan");
    expect(lines[1]).toBe("'=evil(),\"teks, \"\"kutip\"\"\"");
    expect(lines[2]).toBe("15000,");
    expect(lines[3]).toBe("");
  });
});
