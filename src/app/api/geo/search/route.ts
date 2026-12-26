import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

type NominatimItem = {
  display_name?: string;
  lat?: string;
  lon?: string;
  name?: string;
};

declare global {
   
  var __terasNominatimQueue: Promise<unknown> | undefined;
   
  var __terasNominatimLast: number | undefined;
}

/** Antrean sederhana agar permintaan ke Nominatim berjarak minimal 1,1 detik (kebijakan usage). */
function throttle<T>(task: () => Promise<T>): Promise<T> {
  const previous = globalThis.__terasNominatimQueue ?? Promise.resolve();
  const run = previous.catch(() => undefined).then(async () => {
    const wait = Math.max(0, 1100 - (Date.now() - (globalThis.__terasNominatimLast ?? 0)));
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    globalThis.__terasNominatimLast = Date.now();
    return task();
  });
  globalThis.__terasNominatimQueue = run.catch(() => undefined);
  return run;
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 3) return NextResponse.json({ ok: true, results: [] });
  if (q.length > 160) return NextResponse.json({ ok: false, error: "Kata kunci pencarian terlalu panjang." }, { status: 400 });

  try {
    const results = await throttle(async () => {
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.set("q", /yogyakarta|jogja|sleman|bantul/i.test(q) ? q : `${q}, Indonesia`);
      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("limit", "5");
      url.searchParams.set("countrycodes", "id");
      url.searchParams.set("accept-language", "id");
      const res = await fetch(url, {
        headers: {
          "User-Agent": "TerasUsaha/1.0 (terasusahaid@gmail.com)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) throw new Error(`Nominatim ${res.status}`);
      const data = (await res.json()) as NominatimItem[];
      return data
        .map((item) => ({
          label: item.display_name ?? item.name ?? "",
          lat: Number(item.lat),
          lon: Number(item.lon),
        }))
        .filter((r) => r.label && Number.isFinite(r.lat) && Number.isFinite(r.lon));
    });
    return NextResponse.json({ ok: true, results });
  } catch (error) {
    console.error("[TerasUsaha] Nominatim error:", error);
    return NextResponse.json(
      { ok: false, error: "Pencarian lokasi sedang tidak tersedia. Anda dapat mengisi koordinat atau menautkan Google Maps secara manual." },
      { status: 502 },
    );
  }
}
