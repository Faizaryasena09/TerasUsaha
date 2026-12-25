import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { findUserById } from "@/services/auth.service";
import { getAdminPaymentInfo, getWalletHistory, listTopupsForUser } from "@/services/wallet.service";
import { WalletClient } from "./wallet-client";

export const metadata: Metadata = { title: "Dompet & Top Up" };

export default async function CustomerWalletPage() {
  const user = await requireUser("/customer/wallet");
  const fresh = findUserById(user.id);
  const topups = listTopupsForUser(user.id);
  const history = getWalletHistory(user.id, 100);
  const destination = getAdminPaymentInfo();
  return (
    <WalletClient
      balance={fresh?.balance ?? 0}
      points={fresh?.points ?? 0}
      topups={topups}
      history={history}
      destination={destination}
    />
  );
}
