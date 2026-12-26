import type { Metadata } from "next";
import { headers } from "next/headers";
import { requireRole } from "@/lib/auth/session";
import { getOrCreateStampProgram, listRecentStampEntriesForMitra, listStampCardsForMitra, ensureMemberCode } from "@/services/stamp.service";
import { findUserById } from "@/services/auth.service";
import { MitraStampsClient } from "./stamps-client";

export const metadata: Metadata = { title: "Stempel Member" };

export default async function MitraStampsPage() {
  const sessionUser = await requireRole(["mitra"], "/mitra/stamps");
  const user = findUserById(sessionUser.id);
  if (!user) return null;

  const program = getOrCreateStampProgram(user.id);
  const cards = listStampCardsForMitra(user.id);
  const entries = listRecentStampEntriesForMitra(user.id, 30);
  // ensure mitra also has member code (not required, but harmless)
  ensureMemberCode(user.id);

  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "http";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const base = `${proto}://${host}`;

  return (
    <MitraStampsClient
      baseUrl={base}
      storeName={user.storeName || user.name}
      program={{
        name: program.name,
        stampTarget: program.stampTarget,
        rewardNote: program.rewardNote,
        isActive: program.isActive === 1,
      }}
      cards={cards.map((c) => ({
        id: c.id,
        customerName: c.customerName,
        customerPhone: c.customerPhone,
        customerMemberCode: c.customerMemberCode,
        stamps: c.stamps,
        stampTarget: c.stampTarget,
        rewardsRedeemed: c.rewardsRedeemed,
        updatedAt: c.updatedAt,
      }))}
      entries={entries.map((e) => ({
        id: e.id,
        delta: e.delta,
        stampsAfter: e.stampsAfter,
        source: e.source,
        note: e.note,
        actorName: e.actorName,
        createdAt: e.createdAt,
        customerName: e.customerName,
        customerMemberCode: e.customerMemberCode,
      }))}
    />
  );
}
