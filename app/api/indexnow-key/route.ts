import { NextResponse } from "next/server";
import { getB2bSeoConfig } from "@/lib/seo/seo-data-providers";

export async function GET() {
  const cfg = await getB2bSeoConfig();
  const key = (cfg.indexNowKey || process.env.INDEXNOW_KEY || "azul7f9e3c2a1b4d8e6f0a5c9b2d4e8f").trim();

  return new NextResponse(key, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
