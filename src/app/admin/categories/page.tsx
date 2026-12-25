import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { getCategories } from "@/services/catalog.service";
import { CategoriesAdminClient } from "./categories-client";

export const metadata: Metadata = { title: "Kelola Kategori" };

export default async function AdminCategoriesPage() {
  await requireRole(["admin"], "/admin/categories");
  const categories = getCategories(false).map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    icon: c.icon,
    sortOrder: c.sortOrder,
    isActive: c.isActive,
    productCount: c.productCount,
  }));
  return <CategoriesAdminClient categories={categories} />;
}
