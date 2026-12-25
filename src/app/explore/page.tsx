import { getCategories } from "@/services/catalog.service";
import { ExploreClient } from "./explore-client";

export const dynamic = "force-dynamic";

export const metadata = { title: "Jelajahi Produk" };

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const one = (key: string) => {
    const v = sp[key];
    return Array.isArray(v) ? v[0] : v;
  };
  const categories = getCategories(true);
  return (
    <ExploreClient
      categories={categories}
      initial={{
        q: one("q") ?? "",
        category: one("category") ?? "",
        sort: one("sort") ?? "terbaru",
        highlighted: one("highlighted") === "1",
        available: one("available") === "1",
        minPrice: one("minPrice") ?? "",
        maxPrice: one("maxPrice") ?? "",
        page: Number(one("page") ?? "1") || 1,
      }}
    />
  );
}
