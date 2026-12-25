import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { findUserById } from "@/services/auth.service";
import { getMitraProducts } from "@/services/mitra.service";
import { POINT_RULES, getPlanLimits } from "@/config/business";
import { PromotionsClient } from "./promotions-client";

export const metadata: Metadata = { title: "Promosi & Slot" };

export default async function MitraPromotionsPage() {
  const sessionUser = await requireRole(["mitra"], "/mitra/promotions");
  const user = findUserById(sessionUser.id);
  if (!user) return null;
  const limits = getPlanLimits(user);
  const products = getMitraProducts(user.id);

  return (
    <PromotionsClient
      plan={limits.plan}
      canHighlight={limits.canHighlight}
      bannerSlots={limits.bannerSlots}
      baseBannerSlots={limits.baseBannerSlots}
      bonusBannerSlots={limits.bonusBannerSlots}
      bonusPlusGoSlots={limits.bonusPlusGoSlots}
      aiDailyLimit={limits.aiDailyLimit}
      adminFeePerPortion={limits.adminFeePerPortion}
      points={user.points}
      costs={{ banner: POINT_RULES.bannerSlotCost, plusgo: POINT_RULES.extraPlusGoSlotCost }}
      products={products.map((p) => ({
        id: p.id,
        name: p.name,
        imageUrl: p.imageUrl,
        categoryName: p.categoryName,
        price: p.price,
        stock: p.stock,
        status: p.status,
        isHighlighted: p.isHighlighted === 1,
        promotionExpiresAt: p.promotionExpiresAt,
      }))}
    />
  );
}
