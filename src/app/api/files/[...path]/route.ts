import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { uploadsRoot } from "@/lib/storage";

export const dynamic = "force-dynamic";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await context.params;
  if (!Array.isArray(segments) || segments.length === 0) {
    return NextResponse.json({ ok: false, error: "Berkas tidak ditemukan." }, { status: 404 });
  }
  const root = path.resolve(uploadsRoot());
  const target = path.resolve(root, ...segments);
  // Cegah path traversal: berkas harus berada di dalam data/uploads.
  if (target !== root && !target.startsWith(root + path.sep)) {
    return NextResponse.json({ ok: false, error: "Akses ditolak." }, { status: 400 });
  }
  const ext = path.extname(target).toLowerCase();
  const contentType = CONTENT_TYPES[ext];
  if (!contentType) return NextResponse.json({ ok: false, error: "Berkas tidak ditemukan." }, { status: 404 });

  try {
    const data = await fs.readFile(target);
    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Berkas tidak ditemukan." }, { status: 404 });
  }
}
