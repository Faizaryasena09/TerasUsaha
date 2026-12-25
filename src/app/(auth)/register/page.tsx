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
  if (user) redirect(user.role === "admin" ? "/admin" : user.role === "mitra" ? "/mitra" : "/");
  const sp = await searchParams;
  const raw = Array.isArray(sp.role) ? sp.role[0] : sp.role;
  return <RegisterForms initialRole={raw === "mitra" ? "mitra" : "customer"} />;
}
