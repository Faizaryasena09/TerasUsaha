"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Crosshair, ExternalLink, Link2, Loader2, MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { googleMapsSearchUrl, parseGoogleMapsUrl, type LatLon } from "@/lib/maps";

const MapInner = dynamic(() => import("./map-inner").then((m) => m.MapInner), {
  ssr: false,
  loading: () => (
    <div className="grid h-[280px] w-full place-items-center rounded-2xl border border-line bg-primary-soft text-sm text-muted">
      Memuat peta…
    </div>
  ),
});

const DEFAULT_CENTER: [number, number] = [-7.7956, 110.3695];

type GeoResult = { label: string; lat: number; lon: number };

export function MapPicker({
  value,
  onChange,
  height = 280,
  searchable = true,
}: {
  value: LatLon | null;
  onChange: (value: LatLon | null) => void;
  height?: number;
  searchable?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [linkInput, setLinkInput] = useState("");
  const [message, setMessage] = useState("");

  const center: [number, number] = value ? [value.lat, value.lon] : DEFAULT_CENTER;

  async function runSearch() {
    if (query.trim().length < 3) {
      setMessage("Ketik minimal 3 karakter nama tempat atau jalan.");
      return;
    }
    setSearching(true);
    setMessage("");
    setResults([]);
    try {
      const res = await fetch(`/api/geo/search?q=${encodeURIComponent(query.trim())}`, { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; results?: GeoResult[]; error?: string };
      if (!json.ok) {
        setMessage(json.error ?? "Pencarian lokasi gagal.");
        return;
      }
      if (!json.results || json.results.length === 0) {
        setMessage("Lokasi tidak ditemukan. Coba nama jalan/kecamatan lain atau tandai langsung di peta.");
        return;
      }
      setResults(json.results);
    } catch {
      setMessage("Pencarian lokasi tidak dapat dihubungi. Tandai lokasi langsung di peta.");
    } finally {
      setSearching(false);
    }
  }

  function pick(lat: number, lon: number, label?: string) {
    onChange({ lat, lon });
    setResults([]);
    setMessage("");
    if (label) toast.success(`Lokasi dipilih: ${label.split(",").slice(0, 2).join(",")}`);
  }

  function useMyLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setMessage("Browser tidak mendukung geolokasi. Tandai lokasi manual di peta.");
      return;
    }
    setLocating(true);
    setMessage("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        pick(pos.coords.latitude, pos.coords.longitude);
        toast.success("Lokasi perangkat berhasil dipakai.");
        setLocating(false);
      },
      () => {
        setMessage("Izin lokasi ditolak atau lokasi tidak tersedia. Tandai lokasi manual di peta.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  function applyLink() {
    const parsed = parseGoogleMapsUrl(linkInput);
    if (!parsed) {
      setMessage("Tautan Google Maps tidak dikenali. Salin tautan yang memuat koordinat, contoh: https://maps.google.com/?q=-7.79,110.36");
      return;
    }
    pick(parsed.lat, parsed.lon);
    setShowLink(false);
    setLinkInput("");
    toast.success("Koordinat dari tautan berhasil dipakai.");
  }

  return (
    <div className="space-y-3">
      {searchable ? (
        <div className="space-y-2">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void runSearch();
                  }
                }}
                placeholder="Cari jalan / tempat, mis. Malioboro Yogyakarta"
                className="pl-9"
                aria-label="Cari lokasi"
              />
            </div>
            <Button type="button" variant="outline" onClick={() => void runSearch()} disabled={searching}>
              {searching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Cari
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={useMyLocation} disabled={locating}>
              {locating ? <Loader2 className="size-3.5 animate-spin" /> : <Crosshair className="size-3.5" />} Gunakan lokasi saya
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setShowLink((v) => !v)}>
              <Link2 className="size-3.5" /> Tempel tautan Google Maps
            </Button>
          </div>
          {showLink ? (
            <div className="flex gap-2 rounded-xl border border-line bg-background p-2">
              <Input
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://maps.google.com/?q=-7.7928,110.3659"
                aria-label="Tautan Google Maps"
              />
              <Button type="button" variant="outline" onClick={applyLink}>Terapkan</Button>
            </div>
          ) : null}
          {results.length > 0 ? (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
              {results.map((r, idx) => (
                <li key={`${r.lat}-${r.lon}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => pick(r.lat, r.lon, r.label)}
                    className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm transition hover:bg-primary-soft"
                  >
                    <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span className="line-clamp-2">{r.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {message ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{message}</p> : null}
        </div>
      ) : null}

      <MapInner
        center={center}
        marker={value}
        onPick={(lat, lon) => pick(lat, lon)}
        height={height}
        markerLabel=""
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          {value ? (
            <>
              📍 {value.lat.toFixed(5)}, {value.lon.toFixed(5)} · klik peta untuk menggeser titik
            </>
          ) : (
            "Belum ada titik lokasi. Klik peta atau cari lokasi di atas."
          )}
        </span>
        {value ? (
          <a
            href={googleMapsSearchUrl(value.lat, value.lon)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            Buka di Google Maps <ExternalLink className="size-3" />
          </a>
        ) : null}
      </div>
    </div>
  );
}
