import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { findUserById } from "@/services/auth.service";
import { listMembershipsForUser } from "@/services/membership.service";
import { BUSINESS, getEffectivePlan, getMembershipPrice, getPlanLimits } from "@/config/business";
import { MembershipClient } from "./membership-client";

export const metadata: Metadata = { title: "Langganan Mitra" };

export default async function MitraMembershipPage() {
  const sessionUser = await requireRole(["mitra"], "/mitra/membership");
  const user = findUserById(sessionUser.id);
  if (!user) return null;

  const now = new Date();
  const plan = getEffectivePlan(user, now);
  const limits = getPlanLimits(user, now);
  const memberships = listMembershipsForUser(user.id);

  return (
    <MembershipClient
      plan={plan}
      balance={user.balance}
      plusExpiresAt={user.plusExpiresAt}
      goExpiresAt={user.goExpiresAt}
      limits={{
        adminFeePerPortion: limits.adminFeePerPortion,
        bannerSlots: limits.bannerSlots,
        aiDailyLimit: limits.aiDailyLimit,
        baseBannerSlots: limits.baseBannerSlots,
        bonusBannerSlots: limits.bonusBannerSlots,
        bonusPlusGoSlots: limits.bonusPlusGoSlots,
      }}
      prices={{
        plus: getMembershipPrice("plus", user, now),
        go: getMembershipPrice("go", user, now),
        goRegular: BUSINESS.plans.go.price,
        goUpgrade: BUSINESS.plans.go.upgradeFromPlusPrice ?? BUSINESS.plans.go.price,
      }}
      memberships={memberships.map((m) => ({
        id: m.id,
        plan: m.plan,
        price: m.price,
        durationDays: m.durationDays,
        startsAt: m.startsAt,
        endsAt: m.endsAt,
        status: m.status,
        createdAt: m.createdAt,
      }))}
    />
  );
}
