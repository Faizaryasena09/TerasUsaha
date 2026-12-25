"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";

/** Ambil digit saja, buang nol di depan, dan batasi panjang agar aman untuk rupiah. */
export function normalizeRupiahDigits(value: string, maxDigits = 12): string {
  const digits = String(value ?? "")
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "");
  return digits.slice(0, maxDigits);
}

/** "15000" -> "15.000" untuk tampilan input. */
export function formatRupiahDigits(digits: string): string {
  if (!digits) return "";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Number(digits));
}

type RupiahInputProps = Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  /** Nilai mentah berupa digit saja, mis. "15000". */
  value: string;
  /** Menerima digit mentah tanpa titik. */
  onValueChange: (digits: string) => void;
  maxDigits?: number;
};

/**
 * Input nominal rupiah yang otomatis menampilkan titik pemisah ribuan
 * (15000 -> 15.000) sementara state induk tetap menyimpan angka mentah.
 */
export function RupiahInput({ value, onValueChange, maxDigits = 12, ...props }: RupiahInputProps) {
  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={formatRupiahDigits(value)}
      onChange={(e) => onValueChange(normalizeRupiahDigits(e.target.value, maxDigits))}
    />
  );
}
