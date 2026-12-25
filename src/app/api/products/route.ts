import { NextResponse, type NextRequest } from "next/server";
import { listProducts, getCategories } from "@/services/catalog.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const num = (key: string) => {
    const raw = sp.get(key);
    if (raw === null || raw === "") return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  };
  const sortRaw = sp.get("sort") || "terbaru";
  const sort = (["terbaru", "termurah", "termahal", "populer", "terdekat"] as const).includes(
    sortRaw as "terbaru" | "termurah" | "termahal" | "populer" | "terdekat",
  )
    ? (sortRaw as "terbaru" | "termurah" | "termahal" | "populer" | "terdekat")
    : "terbaru";
  try {
    const result = listProducts({
      q: sp.get("q")?.trim() || undefined,
      categorySlug: sp.get("category")?.trim() || undefined,
      storeId: sp.get("storeId")?.trim() || undefined,
      minPrice: num("minPrice"),
      maxPrice: num("maxPrice"),
      availableOnly: sp.get("available") === "1",
      highlightedOnly: sp.get("highlighted") === "1",
      sort,
      lat: num("lat") ?? null,
      lon: num("lon") ?? null,
      page: num("page") ?? 1,
      limit: num("limit") ?? 12,
    });
    return NextResponse.json({ ok: true, ...result, categories: getCategories(true) });
  } catch (error) {
    console.error("[TerasUsaha] GET /api/products error:", error);
    return NextResponse.json({ ok: false, error: "Gagal memuat produk." }, { status: 500 });
  }
}
