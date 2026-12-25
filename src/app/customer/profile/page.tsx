import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { findUserById } from "@/services/auth.service";
import { ProfileForms } from "./profile-forms";

export const metadata: Metadata = { title: "Profil & Keamanan" };

export default async function CustomerProfilePage() {
  const sessionUser = await requireUser("/customer/profile");
  const user = findUserById(sessionUser.id);
  if (!user) return null;

  return (
    <div>
      <div className="mb-5">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Profil &amp; Keamanan</h1>
        <p className="mt-1 text-sm text-muted">Perbarui data diri, alamat pengiriman, dan password akun TerasUsaha Anda.</p>
      </div>
      <ProfileForms
        initial={{ name: user.name, phone: user.phone, address: user.address }}
        account={{
          email: user.email,
          role: user.role,
          createdAt: user.createdAt,
          balance: user.balance,
          points: user.points,
          hasPassword: Boolean(user.passwordHash),
          googleConnected: Boolean(user.googleId),
        }}
      />
    </div>
  );
}
