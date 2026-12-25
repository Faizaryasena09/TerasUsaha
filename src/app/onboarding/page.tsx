import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { OnboardingForm } from "./onboarding-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lengkapi Profil" };

export default async function OnboardingPage() {
  const user = await requireUser("/onboarding");
  if (user.role === "admin") redirect("/admin");
  const needsProfile = !user.phone || !user.address;
  return (
    <div className="container-page py-10">
      <div className="mx-auto max-w-2xl">
        <div className="rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)] sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Onboarding</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">
            {needsProfile ? `Lengkapi profil, ${user.name.split(" ")[0]}` : "Profil Anda sudah lengkap"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {needsProfile
              ? "Kami perlu nomor WhatsApp dan alamat pengiriman agar pesanan serta akun Anda berjalan lancar."
              : "Anda tetap dapat memperbarui data di bawah ini. Ingin mulai berjualan? Aktifkan opsi menjadi mitra."}
          </p>
          <div className="mt-6">
            <OnboardingForm user={user} />
          </div>
        </div>
      </div>
    </div>
  );
}
