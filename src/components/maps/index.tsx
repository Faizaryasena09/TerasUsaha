"use client";

import dynamic from "next/dynamic";

const MapInner = dynamic(() => import("./map-inner").then((m) => m.MapInner), {
  ssr: false,
  loading: () => (
    <div className="grid h-[240px] w-full place-items-center rounded-2xl border border-line bg-primary-soft text-sm text-muted">
      Memuat peta…
    </div>
  ),
});

export { MapPicker } from "./map-picker";

export function StoreMap({
  lat,
  lon,
  height = 220,
  label,
  zoom = 15,
}: {
  lat: number | null;
  lon: number | null;
  height?: number;
  label?: string;
  zoom?: number;
}) {
  if (lat == null || lon == null || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return (
      <div className="grid h-[200px] place-items-center rounded-2xl border border-dashed border-line bg-background text-sm text-muted">
        Titik peta belum diatur oleh mitra.
      </div>
    );
  }
  return (
    <MapInner
      center={[lat, lon]}
      marker={{ lat, lon }}
      height={height}
      interactive={false}
      zoom={zoom}
      markerLabel={label ?? ""}
    />
  );
}
