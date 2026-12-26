import { notFound, redirect } from "next/navigation";
import { getStoreBySlugOrId, isStorePageVisible } from "@/services/catalog.service";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getStoreBySlugOrId(id);
  return { title: store ? store.name : "Toko tidak ditemukan", description: store?.description };
}

export default async function StoreDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getStoreBySlugOrId(id);
  if (!store || !isStorePageVisible(store)) notFound();
  redirect("/" + encodeURIComponent(store.slug));
}
