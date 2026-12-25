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

  return (
    <StoreSettings
      storeId={user.id}
      plan={limits.plan}
      isClosed={user.isClosed === 1}
      initial={{
        storeName: user.storeName ?? "",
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
