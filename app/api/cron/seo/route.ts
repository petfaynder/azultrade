import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { runB2bAutopilotShift } from "@/lib/seo/seo-autopilot-engine";
import { runExportCouncilDebate } from "@/lib/ai/seo-council";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request, { allowCron: true });
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const task = searchParams.get("task") || "seo_daily";

    if (task === "seo_weekly") {
      const [shiftResult, council] = await Promise.all([
        runB2bAutopilotShift("seo_weekly"),
        runExportCouncilDebate({ focusSiloSlug: "agricultural-machinery" }),
      ]);
      return NextResponse.json({ ok: true, task, shiftResult, council });
    }

    const shiftResult = await runB2bAutopilotShift("seo_daily");
    return NextResponse.json({ ok: true, task, shiftResult });
  } catch (error: unknown) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Cron shift failed" },
      { status: 500 }
    );
  }
}
