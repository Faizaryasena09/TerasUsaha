"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";

export interface MapInnerProps {
  center: [number, number];
  marker?: { lat: number; lon: number } | null;
  onPick?: (lat: number, lon: number) => void;
  height?: number;
  interactive?: boolean;
  zoom?: number;
  markerLabel?: string;
}

function pinIcon(color: string, label?: string) {
  return L.divIcon({
    className: "teras-pin",
    html: `<div style="position:relative;width:34px;height:34px;transform:translate(-50%,-100%);">
      <div style="position:absolute;left:50%;top:0;width:28px;height:28px;margin-left:-14px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};box-shadow:0 6px 14px rgba(23,35,28,.28);border:3px solid #fff;display:flex;align-items:center;justify-content:center;">
        <span style="transform:rotate(45deg);color:#fff;font-size:12px;font-weight:800;font-family:Inter,Arial,sans-serif;">${label ?? ""}</span>
      </div>
      <div style="position:absolute;left:50%;bottom:-3px;width:10px;height:6px;margin-left:-5px;border-radius:50%;background:rgba(23,35,28,.25);filter:blur(1px);"></div>
    </div>`,
    iconSize: [34, 34],
    iconAnchor: [0, 0],
  });
}

function Recenter({ center, zoom }: { center: [number, number]; zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    if (Number.isFinite(center[0]) && Number.isFinite(center[1])) {
      map.setView(center, zoom ?? map.getZoom(), { animate: true });
    }
  }, [center[0], center[1], zoom, map]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function ClickHandler({ onPick }: { onPick: (lat: number, lon: number) => void }) {
  useMapEvents({
    click(event) {
      onPick(
        Math.round(event.latlng.lat * 1e6) / 1e6,
        Math.round(event.latlng.lng * 1e6) / 1e6,
      );
    },
  });
  return null;
}

export function MapInner({ center, marker, onPick, height = 280, interactive = true, zoom = 14, markerLabel }: MapInnerProps) {
  const icon = useMemo(() => pinIcon("#166534", markerLabel), [markerLabel]);
  const position: [number, number] = marker ? [marker.lat, marker.lon] : center;
  return (
    <div style={{ height }} className="w-full overflow-hidden rounded-2xl border border-line bg-primary-soft">
      <MapContainer
        center={position}
        zoom={zoom}
        scrollWheelZoom={interactive}
        dragging={interactive}
        zoomControl={interactive}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {marker ? <Marker position={[marker.lat, marker.lon]} icon={icon} /> : null}
        {interactive && onPick ? <ClickHandler onPick={onPick} /> : null}
        <Recenter center={center} zoom={zoom} />
      </MapContainer>
    </div>
  );
}
