import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { withSiteProfile } from "@/lib/seo/site-settings";
import { collectStandard, prepareStandard } from "@/lib/seo/seo-standard";
import {
  runDailySeoShift,
  runMonthlySeoShift,
  runWeeklySeoGeoShift,
} from "@/lib/seo/seo-autopilot-engine";
import { runAutonomousLiveSentinelShift } from "@/lib/seo/seo-autonomous-agent";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function verifyCronBearer(request: NextRequest): boolean {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (secret.length < 16) return false;
  const header = request.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  if (header.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(header), Buffer.from(expected));
}

async function handleCron(request: NextRequest) {
  const isCron = verifyCronBearer(request);
  if (!isCron) {
    const auth = await requireAdminApiAuth(request, { allowCron: true });
    if (!auth.ok) return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const task = searchParams.get("task") || "seo_daily";

  try {
    const result = await withSiteProfile(async () => {
      switch (task) {
        case "seo_prepare":
          return { task, result: await prepareStandard() };
        case "seo_collect":
          return { task, result: await collectStandard() };
        case "seo_daily":
          return { task, result: await runDailySeoShift() };
        case "seo_weekly":
          return { task, result: await runWeeklySeoGeoShift() };
        case "seo_monthly":
          return { task, result: await runMonthlySeoShift() };
        case "seo_sentinel":
          return { task, result: await runAutonomousLiveSentinelShift() };
        default:
          throw new Error(`Geçersiz SEO cron görevi: ${task}`);
      }
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        ok: false,
        task,
        error: error instanceof Error ? error.message : "SEO cron vardiyası başarısız.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}
