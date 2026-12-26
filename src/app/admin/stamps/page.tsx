import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { listAllMembersForAdmin, listAllStampCardsForAdmin } from "@/services/stamp.service";
import { AdminStampsClient } from "./stamps-client";

export const metadata: Metadata = { title: "Stempel Member" };

export default async function AdminStampsPage() {
  await requireRole(["admin"], "/admin/stamps");
  const cards = listAllStampCardsForAdmin(400);
  const members = listAllMembersForAdmin(400);
  return (
    <AdminStampsClient
      cards={cards.map((c) => ({
        id: c.id,
        storeName: c.storeName,
        customerName: c.customerName,
        customerPhone: c.customerPhone,
        customerMemberCode: c.customerMemberCode,
        stamps: c.stamps,
        stampTarget: c.stampTarget,
        rewardsRedeemed: c.rewardsRedeemed,
        updatedAt: c.updatedAt,
        programName: c.programName,
      }))}
      members={members.map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        phone: m.phone,
        memberCode: m.memberCode,
        role: m.role,
        stampCardCount: m.stampCardCount,
      }))}
    />
  );
}
