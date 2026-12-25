import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { listTopupsForAdmin, listAllWalletTransactions } from "@/services/wallet.service";
import { listAllMemberships } from "@/services/membership.service";
import { TOPUP_STATUSES } from "@/constants/status";
import { TransactionsAdminClient } from "./transactions-client";

export const metadata: Metadata = { title: "Transaksi & Top Up" };

export default async function AdminTransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; tab?: string }>;
}) {
  await requireRole(["admin"], "/admin/transactions");
  const sp = await searchParams;
  const status = sp.status && (TOPUP_STATUSES as readonly string[]).includes(sp.status) ? sp.status : "semua";
  const tab = sp.tab === "wallet" || sp.tab === "memberships" ? sp.tab : "topups";

  const topups = listTopupsForAdmin(undefined, 300).map((t) => ({
    id: t.id,
    userId: t.userId,
    userName: t.userName,
    userEmail: t.userEmail,
    userPhone: t.userPhone,
    storeName: t.storeName,
    amount: t.amount,
    proofUrl: t.proofUrl,
    status: t.status,
    note: t.note,
    adminNote: t.adminNote,
    createdAt: t.createdAt,
    expiresAt: t.expiresAt,
    reviewedAt: t.reviewedAt,
  }));
  const walletTx = listAllWalletTransactions(200).map((w) => ({
    id: w.id,
    userName: w.userName,
    userEmail: w.userEmail,
    type: w.type,
    amount: w.amount,
    balanceAfter: w.balanceAfter,
    note: w.note,
    createdAt: w.createdAt,
  }));
  const memberships = listAllMemberships(200).map((m) => ({
    id: m.id,
    userName: m.userName,
    userEmail: m.userEmail,
    storeName: m.storeName,
    plan: m.plan,
    price: m.price,
    durationDays: m.durationDays,
    startsAt: m.startsAt,
    endsAt: m.endsAt,
    status: m.status,
    createdAt: m.createdAt,
  }));

  return <TransactionsAdminClient topups={topups} walletTx={walletTx} memberships={memberships} initialStatus={status} initialTab={tab} />;
}
