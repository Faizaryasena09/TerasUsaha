import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { listAllBanners } from "@/services/admin.service";
import { BannersAdminClient } from "./promotions-client";

export const metadata: Metadata = { title: "Kelola Banner Promosi" };

export default async function AdminPromotionsPage() {
  await requireRole(["admin"], "/admin/promotions");
  const banners = listAllBanners().map((b) => ({
    id: b.id,
    title: b.title,
    subtitle: b.subtitle,
    imageUrl: b.imageUrl,
    linkUrl: b.linkUrl,
    slot: b.slot,
    isActive: b.isActive,
    startsAt: b.startsAt,
    endsAt: b.endsAt,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
  }));
  return <BannersAdminClient banners={banners} />;
}
