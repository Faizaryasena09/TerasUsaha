import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { findUserById } from "@/services/auth.service";
import { getPlanLimits } from "@/config/business";
import { StoreSettings } from "./store-settings";

export const metadata: Metadata = { title: "Pengaturan Toko" };

export default async function MitraStorePage() {
  const sessionUser = await requireRole(["mitra"], "/mitra/store");
  const user = findUserById(sessionUser.id);
  if (!user) return null;
  const limits = getPlanLimits(user);
  const slugUpdatedAt = user.storeSlugUpdatedAt;
  const nextSlugChangeAt = slugUpdatedAt
    ? new Date(new Date(slugUpdatedAt).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
    : null;

  return (
    <StoreSettings
      storeId={user.id}
      plan={limits.plan}
      canCustomSlug={true}
      isClosed={user.isClosed === 1}
      slugUpdatedAt={slugUpdatedAt}
      nextSlugChangeAt={nextSlugChangeAt}
      initial={{
        storeName: user.storeName ?? "",
        storeSlug: user.storeSlug ?? "",
        storeDesc: user.storeDesc ?? "",
        storePhoto: user.storePhoto ?? "",
        storeCover: user.storeCover ?? "",
        locationText: user.locationText ?? "",
        lat: user.lat,
        lon: user.lon,
        openTime: user.openTime || "08:00",
        closeTime: user.closeTime || "20:00",
        phone: user.phone,
        danaNumber: user.danaNumber ?? "",
        gopayNumber: user.gopayNumber ?? "",
        bankAccount: user.bankAccount ?? "",
        qrisUrl: user.qrisUrl ?? "",
      }}
    />
  );
}
