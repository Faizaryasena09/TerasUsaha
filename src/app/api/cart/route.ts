import { NextResponse, type NextRequest } from "next/server";
import { getActionUser } from "@/lib/auth/session";
import { getCartItemViews, mergeCart, replaceCart } from "@/services/cart.service";
import { isAppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (isAppError(error)) return NextResponse.json({ ok: false, error: error.message, code: error.code }, { status: error.status });
  console.error("[TerasUsaha] /api/cart error:", error);
  return NextResponse.json({ ok: false, error: "Terjadi kesalahan pada keranjang." }, { status: 500 });
}

function parseItems(body: unknown): { productId: string; qty: number }[] {
  if (typeof body !== "object" || body === null) return [];
  const raw = (body as { items?: unknown }).items;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((it) => ({
      productId: String((it as { productId?: unknown })?.productId ?? ""),
      qty: Number((it as { qty?: unknown })?.qty ?? 0),
    }))
    .filter((it) => it.productId && Number.isFinite(it.qty));
}

export async function GET() {
  try {
    const user = await getActionUser();
    if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    return NextResponse.json({ ok: true, items: getCartItemViews(user.id) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getActionUser();
    if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    return NextResponse.json({ ok: true, items: mergeCart(user.id, parseItems(body)) });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getActionUser();
    if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    return NextResponse.json({ ok: true, items: replaceCart(user.id, parseItems(body)) });
  } catch (error) {
    return fail(error);
  }
}
