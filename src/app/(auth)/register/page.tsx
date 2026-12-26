import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { RegisterForms } from "./register-forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Daftar" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  const sp = await searchParams;
  const one = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const nextRaw = one("next") ?? "";
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "";
  if (user) redirect(next || (user.role === "admin" ? "/admin" : user.role === "mitra" ? "/mitra" : "/"));
  const raw = one("role");
  const ref = (one("ref") ?? "").trim().slice(0, 32);
  return <RegisterForms initialRole={raw === "mitra" ? "mitra" : "customer"} next={next} inviteCode={ref} />;
}
