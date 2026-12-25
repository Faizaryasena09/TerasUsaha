import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { getMitraProducts } from "@/services/mitra.service";
import { getCategories } from "@/services/catalog.service";
import { getPlanLimits } from "@/config/business";
import { ProductsManager } from "./products-manager";

export const metadata: Metadata = { title: "Kelola Produk" };

export default async function MitraProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const user = await requireRole(["mitra"], "/mitra/products");
  const products = getMitraProducts(user.id);
  const categories = getCategories(true).map((c) => ({ id: c.id, name: c.name }));
  const limits = getPlanLimits(user);
  const sp = await searchParams;
  return (
    <ProductsManager
      products={products}
      categories={categories}
      plan={limits.plan}
      canHighlight={limits.canHighlight}
      bannerSlots={limits.bannerSlots}
      openNew={sp.new === "1"}
    />
  );
}
