import { type NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { requireAdminApiAuth } from "@/lib/auth";
import { prisma, isDatabaseConfigured } from "@/lib/db";

const ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp", "svg", "pdf"]);

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const formData = await request.formData();
    const files = formData.getAll("images") as File[];
    const altTexts = formData.getAll("altTexts") as string[];

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No image files provided." }, { status: 400 });
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadDir, { recursive: true });

    const uploadedImages = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const altText = altTexts[i] || file.name.replace(/\.[^.]+$/, "");
      const ext = (file.name.split(".").pop() || "webp").toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!ALLOWED_EXT.has(ext)) continue;

      const bytes = Buffer.from(await file.arrayBuffer());
      if (bytes.byteLength > 15 * 1024 * 1024) continue; // 15MB safety limit

      const fileName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
      await fs.writeFile(path.join(uploadDir, fileName), bytes);
      const imageUrl = `/uploads/${fileName}`;

      let recordId = fileName;
      if (isDatabaseConfigured()) {
        const saved = await prisma.mediaAsset.create({
          data: {
            fileName,
            url: imageUrl,
            altText,
            mimeType: file.type || `image/${ext}`,
            sizeBytes: bytes.byteLength,
          },
        });
        recordId = saved.id;
      }

      uploadedImages.push({
        id: recordId,
        url: imageUrl,
        alt_text: altText,
        file_name: fileName,
      });
    }

    if (uploadedImages.length === 0) {
      return NextResponse.json({ error: "No valid files were uploaded." }, { status: 400 });
    }

    return NextResponse.json({ uploadedImages }, { status: 200 });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to upload image(s)" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ media: [] }, { status: 200 });
  }

  try {
    const rows = await prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json(
      {
        media: rows.map((r) => ({
          id: r.id,
          url: r.url,
          alt_text: r.altText,
          file_name: r.fileName,
          created_at: r.createdAt.toISOString(),
        })),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ media: [] }, { status: 200 });
  }
}
