export interface LatLon {
  lat: number;
  lon: number;
}

function valid(lat: number, lon: number): LatLon | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6 };
}

/**
 * Mengurai tautan Google Maps (atau teks koordinat) menjadi { lat, lon }.
 * Didukung: `@-7.79,110.36,17z`, `!3d-7.79!4d110.36`, `?q=-7.79,110.36`, `maps?ll=`.
 */
export function parseGoogleMapsUrl(input: string | null | undefined): LatLon | null {
  if (!input) return null;
  const text = String(input).trim();
  if (!text) return null;

  const plain = text.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
  if (plain) return valid(Number(plain[1]), Number(plain[2]));

  // Data place: !3dLAT!4dLON
  const place = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (place) return valid(Number(place[1]), Number(place[2]));

  // @LAT,LON,ZOOM
  const at = text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,[\d.]+z)?/);
  if (at) return valid(Number(at[1]), Number(at[2]));

  // Query q= / ll= / sll=
  const query = text.match(/[?&](?:q|ll|sll|center|destination)=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i);
  if (query) return valid(Number(query[1]), Number(query[2]));

  return null;
}

export function googleMapsSearchUrl(lat: number, lon: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
}

export function openStreetMapDirectionsUrl(lat: number, lon: number): string {
  return `https://www.openstreetmap.org/directions?to=${lat}%2C${lon}`;
}
