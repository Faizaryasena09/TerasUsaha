import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { findUserById } from "@/services/auth.service";
import { getAiUsage, isAiConfigured } from "@/lib/ai";
import { getEffectivePlan } from "@/config/business";
import { SettingsForms } from "./settings-forms";

export const metadata: Metadata = { title: "Pengaturan Akun" };

export default async function MitraSettingsPage() {
  const sessionUser = await requireRole(["mitra"], "/mitra/settings");
  const user = findUserById(sessionUser.id);
  if (!user) return null;
  const usage = getAiUsage(user);

  return (
    <SettingsForms
      initial={{ name: user.name, phone: user.phone, address: user.address }}
      account={{
        email: user.email,
        createdAt: user.createdAt,
        hasPassword: Boolean(user.passwordHash),
        googleConnected: Boolean(user.googleId),
        balance: user.balance,
        points: user.points,
        plan: getEffectivePlan(user),
      }}
      ai={{ used: usage.used, limit: usage.limit, remaining: usage.remaining, configured: isAiConfigured() }}
    />
  );
}
