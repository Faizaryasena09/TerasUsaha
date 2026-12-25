import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { listAdminProducts } from "@/services/admin.service";
import { ProductsAdminClient } from "./products-client";

export const metadata: Metadata = { title: "Moderasi Produk" };

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireRole(["admin"], "/admin/products");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const products = listAdminProducts(q).map((p) => ({
    id: p.id,
    name: p.name,
    imageUrl: p.imageUrl,
    categoryName: p.categoryName,
    storeName: p.storeName ?? "-",
    price: p.price,
    stock: p.stock,
    status: p.status,
    isHighlighted: p.isHighlighted,
    soldCount: p.soldCount,
    createdAt: p.createdAt,
  }));

  return <ProductsAdminClient products={products} initialQuery={q} />;
}
