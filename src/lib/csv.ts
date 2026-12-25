/**
 * Utilitas CSV yang aman dari CSV/formula injection.
 * Sel teks yang diawali =, +, -, @, tab, atau CR diberi awalan apostrof agar tidak
 * dieksekusi sebagai formula oleh Excel/Spreadsheet.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "true" : "false";
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return text;
}

export function csvEscape(value: unknown): string {
  const text = sanitizeCsvCell(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** Menghasilkan CSV dengan BOM UTF-8 (agar Excel membaca aksen/emoji) dan CRLF. */
export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
