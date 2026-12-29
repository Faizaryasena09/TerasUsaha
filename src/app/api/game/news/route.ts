import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const FEEDS = ["https://www.antaranews.com/rss/terkini.xml", "https://www.antaranews.com/rss/top-news"];
const TTL = 10 * 60 * 1000;

type Berita = { title: string; date: string; summary: string; link: string };
let cache: { at: number; items: Berita[] } | null = null;

const tag = (xml: string, name: string) => {
  const raw = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? "";
  return raw
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&[nm]dash;/g, "-")
    .replace(/&[lr]squo;/g, "'")
    .replace(/&[lr]dquo;/g, '"')
    .replace(/&amp;/g, "&")
    .trim();
};

const tanggal = (value: string) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })} WIB`;
};

async function ambil(url: string): Promise<Berita[]> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!res.ok) return [];
  const xml = await res.text();
  return (xml.match(/<item[\s>][\s\S]*?<\/item>/g) ?? []).slice(0, 10).map((item) => ({
    title: tag(item, "title"),
    date: tanggal(tag(item, "pubDate")),
    summary: tag(item, "description").slice(0, 280),
    link: tag(item, "link"),
  }));
}

/** Berita terkini dari ANTARA untuk HP di dalam permainan. */
export async function GET() {
  if (!(await getCurrentUser())) {
    return NextResponse.json({ error: "Sesi berakhir. Silakan masuk lagi." }, { status: 401 });
  }
  if (cache && Date.now() - cache.at < TTL) return NextResponse.json({ items: cache.items });

  for (const url of FEEDS) {
    try {
      const items = await ambil(url);
      if (items.length > 0) {
        cache = { at: Date.now(), items };
        return NextResponse.json({ items });
      }
    } catch {
      // Sumber ini gagal dihubungi, coba sumber berikutnya.
    }
  }
  return NextResponse.json({ error: "Berita belum bisa dimuat. Coba lagi beberapa saat." }, { status: 502 });
}
