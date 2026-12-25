import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { CheckoutClient } from "./checkout-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const user = await requireUser("/checkout");
  if (user.role === "admin") redirect("/admin");
  return (
    <div className="container-page py-8">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Checkout</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">Selesaikan Pesanan Anda</h1>
        <p className="mt-1 text-sm text-muted">Periksa kembali produk, alamat, dan metode pembayaran sebelum membuat pesanan.</p>
      </div>
      <CheckoutClient
        user={{
          id: user.id,
          name: user.name,
          phone: user.phone,
          address: user.address,
          balance: user.balance,
          points: user.points,
        }}
      />
    </div>
  );
}
