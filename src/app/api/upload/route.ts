import { NextResponse, type NextRequest } from "next/server";
import { getActionUser } from "@/lib/auth/session";
import { isAppError } from "@/lib/errors";
import { isAllowedFolder, saveChatUpload, saveUpload, type UploadFolder } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const user = await getActionUser();
    if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });

    const form = await request.formData().catch(() => null);
    if (!form) return NextResponse.json({ ok: false, error: "Data unggahan tidak valid." }, { status: 400 });
    const file = form.get("file");
    const folderRaw = String(form.get("folder") ?? "");
    if (!(file instanceof File)) return NextResponse.json({ ok: false, error: "File wajib dipilih." }, { status: 400 });

    if (folderRaw === "chat") {
      const saved = await saveChatUpload(file);
      return NextResponse.json({ ok: true, url: saved.url, storage: saved.storage, name: saved.name, mime: saved.mime, size: saved.size, kind: saved.kind });
    }

    if (!isAllowedFolder(folderRaw)) return NextResponse.json({ ok: false, error: "Folder unggahan tidak dikenal." }, { status: 400 });
    if (folderRaw === "banners" && user.role !== "admin") {
      return NextResponse.json({ ok: false, error: "Hanya admin yang dapat mengunggah banner." }, { status: 403 });
    }

    const saved = await saveUpload(file, folderRaw as UploadFolder);
    return NextResponse.json({ ok: true, url: saved.url, storage: saved.storage });
  } catch (error) {
    if (isAppError(error)) return NextResponse.json({ ok: false, error: error.message, code: error.code }, { status: error.status });
    console.error("[TerasUsaha] upload error:", error);
    return NextResponse.json({ ok: false, error: "Gagal mengunggah gambar." }, { status: 500 });
  }
}
