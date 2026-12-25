import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { ChatClient } from "./chat-client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Chat" };

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser("/chat");
  const sp = await searchParams;
  const initialWith = typeof sp.with === "string" ? sp.with : "";

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mb-7 max-w-2xl">
        <p className="eyebrow">Pesan Internal</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-ink sm:text-[2.5rem]">
          Chat Mitra &amp; Pembeli
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
          Percakapan tersimpan di TerasUsaha dan terkirim real-time lewat WebSocket, tanpa perlu keluar ke aplikasi lain.
        </p>
      </div>
      <ChatClient user={{ id: user.id, name: user.name, role: user.role }} initialWith={initialWith} />
    </div>
  );
}
